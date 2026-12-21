-- =====================================================================
-- Arso Group · Inspecciones de entrada y salida (move-in / move-out)
-- Fotos y estado de cada área de la vivienda. El inquilino las revisa en
-- el portal, puede agregar sus propias notas y fotos, y confirma.
-- La inspección de salida se compara con la de entrada.
-- Necesita: schema.sql (y avisos.sql para los correos).
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

create table if not exists public.inspecciones (
  id                   bigint generated always as identity primary key,
  inquilino_id         uuid not null references public.inquilinos(id) on delete restrict,
  tipo                 text not null check (tipo in ('entrada', 'salida')),
  fecha                date not null default current_date,
  estado               text not null default 'borrador' check (estado in ('borrador', 'enviada', 'confirmada')),
  -- Cada área: {id, nombre, condicion, nota, fotos[], nota_inq, fotos_inq[]}
  areas                jsonb not null default '[]'::jsonb check (jsonb_typeof(areas) = 'array' and jsonb_array_length(areas) <= 40),
  notas                text not null default '' check (length(notas) <= 4000),
  comentario_inquilino text not null default '' check (length(comentario_inquilino) <= 4000),
  enviada              timestamptz,
  confirmada           timestamptz,
  confirmada_por       text,
  creado               timestamptz not null default now()
);
create index if not exists inspecciones_inq_idx on public.inspecciones (inquilino_id, creado desc);

alter table public.inspecciones enable row level security;
drop policy if exists ins_admin on public.inspecciones;
create policy ins_admin on public.inspecciones for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
-- El inquilino solo ve las suyas ya enviadas o confirmadas. No puede cambiarlas directo:
-- usa la función inspeccion_inquilino (abajo).
drop policy if exists ins_ver on public.inspecciones;
create policy ins_ver on public.inspecciones for select to authenticated
  using (inquilino_id = public.mi_inquilino_id() and estado in ('enviada', 'confirmada'));

grant select, insert, update, delete on public.inspecciones to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.inspecciones from anon;

-- ---------- Reglas que protegen la inspección ----------
-- · Solo el inquilino (con inspeccion_inquilino) puede confirmar.
-- · Una inspección confirmada no se puede cambiar ni borrar; primero se reabre.
-- · Las notas y fotos del inquilino no se pierden cuando Arso Group edita.
create or replace function public.proteger_inspeccion() returns trigger
language plpgsql set search_path = public as $$
declare desde_inq boolean := coalesce(current_setting('arso.inspeccion', true), '') = '1';
begin
  if tg_op = 'DELETE' then
    if old.estado = 'confirmada' then raise exception 'Una inspección confirmada no se puede borrar. Primero reábrela.'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if new.estado = 'confirmada' then raise exception 'Una inspección nueva no puede estar confirmada.'; end if;
    new.confirmada := null; new.confirmada_por := null; new.comentario_inquilino := '';
    new.enviada := case when new.estado = 'enviada' then now() end;
    return new;
  end if;
  -- UPDATE
  if new.inquilino_id is distinct from old.inquilino_id then raise exception 'No se puede cambiar el inquilino de una inspección.'; end if;
  if desde_inq then return new; end if;
  if new.estado = 'confirmada' and old.estado <> 'confirmada' then raise exception 'Solo el inquilino puede confirmar.'; end if;
  if old.estado = 'confirmada' and new.estado = 'confirmada' and
     (new.areas is distinct from old.areas or new.fecha is distinct from old.fecha or new.tipo is distinct from old.tipo or new.notas is distinct from old.notas) then
    raise exception 'Esta inspección ya está confirmada. Para cambiarla, primero reábrela.';
  end if;
  -- Conserva lo que escribió el inquilino en cada área (por id de área).
  select coalesce(jsonb_agg((n.a - 'nota_inq' - 'fotos_inq') || coalesce(
           (select jsonb_strip_nulls(jsonb_build_object('nota_inq', o.a->'nota_inq', 'fotos_inq', o.a->'fotos_inq'))
              from jsonb_array_elements(old.areas) o(a) where o.a->>'id' = n.a->>'id' limit 1), '{}'::jsonb)
           order by n.i), '[]'::jsonb)
    into new.areas
    from jsonb_array_elements(new.areas) with ordinality n(a, i);
  new.comentario_inquilino := old.comentario_inquilino;
  new.confirmada_por := case when new.estado = 'confirmada' then old.confirmada_por end;
  new.confirmada := case when new.estado = 'confirmada' then old.confirmada end;
  if new.estado = 'enviada' and old.estado <> 'enviada' then new.enviada := now(); end if;
  if new.estado = 'borrador' then new.enviada := null; end if;
  return new;
end $$;

drop trigger if exists proteger_inspeccion on public.inspecciones;
create trigger proteger_inspeccion before insert or update or delete on public.inspecciones
  for each row execute function public.proteger_inspeccion();
revoke all on function public.proteger_inspeccion() from public, anon, authenticated;

-- ---------- Lo que puede hacer el inquilino ----------
-- p_notas: {"<id de área>": {"nota": "...", "fotos": ["<inquilino>/<inspección>/x.jpg", ...]}, ...}
create or replace function public.inspeccion_inquilino(p_id bigint, p_notas jsonb, p_comentario text, p_confirmar boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  i     public.inspecciones%rowtype;
  pref  text;
  k     text;
  v     jsonb;
  nuevo jsonb;
begin
  select * into i from public.inspecciones where id = p_id for update;
  if not found or i.inquilino_id is distinct from public.mi_inquilino_id() then raise exception 'No se encontró la inspección.'; end if;
  if i.estado <> 'enviada' then raise exception 'Esta inspección ya no se puede cambiar.'; end if;
  if jsonb_typeof(coalesce(p_notas, '{}'::jsonb)) <> 'object' then raise exception 'Datos no válidos.'; end if;
  if length(coalesce(p_comentario, '')) > 4000 then raise exception 'El comentario es muy largo.'; end if;
  pref := i.inquilino_id::text || '/' || i.id::text || '/';

  for k, v in select * from jsonb_each(coalesce(p_notas, '{}'::jsonb)) loop
    if length(coalesce(v->>'nota', '')) > 2000 then raise exception 'Una nota es muy larga.'; end if;
    if jsonb_typeof(coalesce(v->'fotos', '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(v->'fotos', '[]'::jsonb)) > 10 then
      raise exception 'Máximo 10 fotos por área.';
    end if;
    if exists (select 1 from jsonb_array_elements_text(coalesce(v->'fotos', '[]'::jsonb)) f where f not like pref || '%' or f like '%..%') then
      raise exception 'Foto no válida.';
    end if;
  end loop;

  select coalesce(jsonb_agg(case when p_notas ? (a->>'id')
           then a || jsonb_build_object('nota_inq', coalesce(p_notas->(a->>'id')->>'nota', ''), 'fotos_inq', coalesce(p_notas->(a->>'id')->'fotos', '[]'::jsonb))
           else a end order by n), '[]'::jsonb)
    into nuevo
    from jsonb_array_elements(i.areas) with ordinality x(a, n);

  perform set_config('arso.inspeccion', '1', true);
  update public.inspecciones set
    areas = nuevo,
    comentario_inquilino = coalesce(p_comentario, ''),
    estado = case when p_confirmar then 'confirmada' else estado end,
    confirmada = case when p_confirmar then now() else confirmada end,
    confirmada_por = case when p_confirmar then public.mi_email() else confirmada_por end
  where id = p_id;
  perform set_config('arso.inspeccion', '0', true);
end $$;

revoke all on function public.inspeccion_inquilino(bigint, jsonb, text, boolean) from public, anon;
grant execute on function public.inspeccion_inquilino(bigint, jsonb, text, boolean) to authenticated;

-- ---------- Carpeta privada de fotos ----------
-- Ruta: <id del inquilino>/<id de la inspección>/<foto>.jpg
-- Arso Group sube y borra. El inquilino ve las de sus inspecciones y puede
-- agregar fotos solo mientras la inspección está enviada (no puede borrar).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('inspecciones', 'inspecciones', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists insp_admin on storage.objects;
create policy insp_admin on storage.objects for all to authenticated
  using (bucket_id = 'inspecciones' and public.es_admin())
  with check (bucket_id = 'inspecciones' and public.es_admin());

drop policy if exists insp_ver on storage.objects;
create policy insp_ver on storage.objects for select to authenticated
  using (bucket_id = 'inspecciones' and (storage.foldername(name))[1] = public.mi_inquilino_id()::text);

drop policy if exists insp_subir on storage.objects;
create policy insp_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'inspecciones'
    and (storage.foldername(name))[1] = public.mi_inquilino_id()::text
    and exists (select 1 from public.inspecciones s
                 where s.id::text = (storage.foldername(name))[2]
                   and s.inquilino_id = public.mi_inquilino_id() and s.estado = 'enviada'));

-- ---------- Correos ----------
-- Al enviarla: al inquilino (si tienes remitente con tu dominio). Al confirmar: a Arso Group.
create or replace function public.avisar_inspeccion() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  clave text; portal text; rem text;
  inq   record;
  nom_es text := case when new.tipo = 'entrada' then 'entrada (move-in)' else 'salida (move-out)' end;
  nom_en text := case when new.tipo = 'entrada' then 'move-in' else 'move-out' end;
  notas int;
begin
  if new.estado = old.estado then return new; end if;
  if to_regclass('public.avisos_config') is null then return new; end if;
  select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  execute 'select portal_url, remitente from public.avisos_config where id = 1' into portal, rem;
  if clave is null then return new; end if;
  select nombre, email, propiedad into inq from public.inquilinos where id = new.inquilino_id;

  if new.estado = 'enviada' and coalesce(rem, '') <> '' and inq.email is not null then
    perform net.http_post(
      url     := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
      body    := jsonb_build_object(
        'from', rem, 'to', jsonb_build_array(inq.email),
        'subject', 'Revisa tu inspección de ' || nom_es || ' · Please review your ' || nom_en || ' inspection',
        'text', 'Hola ' || split_part(inq.nombre, ' ', 1) || E',\n\n'
          || 'Arso Group terminó la inspección de ' || nom_es || ' de ' || coalesce(nullif(inq.propiedad, ''), 'tu vivienda') || '. '
          || E'Entra al portal, revisa las fotos de cada área y, si ves algo que no está anotado, agrega tu nota y tus fotos. Al terminar toca "Confirmo que la revisé".\n\n'
          || 'Hi ' || split_part(inq.nombre, ' ', 1) || ', Arso Group finished your ' || nom_en || ' inspection. '
          || E'Please open the portal, review the photos of each area, add notes or photos of anything missing, and confirm.\n\n'
          || coalesce(portal, '') || '#inspeccion/' || new.id,
        'html', public.correo_html(
          'Revisa tu inspección de ' || nom_es,
          'Hola ' || split_part(inq.nombre, ' ', 1) || E',\n\n' || 'Arso Group terminó la inspección de ' || nom_es || ' de ' || coalesce(nullif(inq.propiedad, ''), 'tu vivienda') || '.'
            || E'\n\nEntra al portal, revisa las fotos de cada área y, si ves algo que no está anotado, agrega tu nota y tus fotos. Al terminar toca "Confirmo que la revisé".',
          'Please review your ' || nom_en || ' inspection',
          'Hi ' || split_part(inq.nombre, ' ', 1) || E',\n\n' || 'Arso Group finished your ' || nom_en || ' inspection. Please open the portal, review the photos of each area, add notes or photos of anything missing, and confirm.',
          'Revisar · Review', coalesce(portal, '') || '#inspeccion/' || new.id)));
  elsif new.estado = 'confirmada' then
    select count(*) into notas from jsonb_array_elements(new.areas) a
     where coalesce(a->>'nota_inq', '') <> '' or jsonb_array_length(coalesce(a->'fotos_inq', '[]'::jsonb)) > 0;
    perform net.http_post(
      url     := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
      body    := jsonb_build_object(
        'from', public.avisos_de(), 'to', public.avisos_para(),
        'subject', '📋 ' || inq.nombre || ' confirmó su inspección de ' || nom_es,
        'text', inq.nombre || ' · ' || coalesce(nullif(inq.propiedad, ''), 'sin propiedad') || E'\n\n'
          || case when notas > 0 then 'Agregó notas o fotos en ' || notas || ' área(s).' else 'No agregó notas ni fotos.' end
          || case when new.comentario_inquilino <> '' then E'\nComentario: ' || new.comentario_inquilino else '' end
          || E'\n\nVer la inspección: ' || coalesce(portal, '') || '#inspeccion/' || new.id));
  end if;
  return new;
exception when others then
  return new;
end $$;

revoke all on function public.avisar_inspeccion() from public, anon, authenticated;
drop trigger if exists avisar_inspeccion on public.inspecciones;
create trigger avisar_inspeccion after update on public.inspecciones
  for each row execute function public.avisar_inspeccion();
