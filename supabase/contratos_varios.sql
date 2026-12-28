-- =====================================================================
-- Arso Group · Contratos con uno o más inquilinos
-- Un contrato puede tener varios inquilinos. Cada uno firma su parte y
-- recibe su propio correo. El contrato queda "firmado" cuando firman todos.
-- Necesita: contratos.sql (y avisos.sql + correos.sql para los correos).
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

-- ---------- Quién firma cada contrato ----------
create table if not exists public.contrato_firmantes (
  contrato_id      bigint not null references public.contratos(id) on delete cascade,
  inquilino_id     uuid not null references public.inquilinos(id) on delete restrict,
  orden            int not null default 1,
  nombre           text not null default '',
  email            text not null default '',
  firma_nombre     text,
  firma_imagen     text,
  firma_email      text,
  firma_ip         text,
  firma_navegador  text,
  firmado          timestamptz,
  huella           text,
  primary key (contrato_id, inquilino_id)
);
create index if not exists contrato_firmantes_inq_idx on public.contrato_firmantes (inquilino_id);

-- Los contratos que ya existían: su inquilino pasa a ser su firmante (con su firma, si ya firmó).
do $$ begin perform set_config('arso.migrando', '1', false); end $$;
insert into public.contrato_firmantes (contrato_id, inquilino_id, orden, nombre, email,
  firma_nombre, firma_imagen, firma_email, firma_ip, firma_navegador, firmado, huella)
select c.id, c.inquilino_id, 1, coalesce(i.nombre, ''), coalesce(i.email, ''),
       c.firma_nombre, c.firma_imagen, c.firma_email, c.firma_ip, c.firma_navegador,
       case when c.estado = 'firmado' then c.firmado end, case when c.estado = 'firmado' then c.huella end
  from public.contratos c left join public.inquilinos i on i.id = c.inquilino_id
 where not exists (select 1 from public.contrato_firmantes f where f.contrato_id = c.id)
on conflict do nothing;
do $$ begin perform set_config('arso.migrando', '0', false); end $$;

-- ¿Firma este contrato el inquilino que entró? (security definer para no dar vueltas en las reglas)
create or replace function public.soy_firmante(p_contrato bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.contrato_firmantes
                  where contrato_id = p_contrato and inquilino_id = public.mi_inquilino_id())
$$;
revoke all on function public.soy_firmante(bigint) from public, anon;
grant execute on function public.soy_firmante(bigint) to authenticated;

alter table public.contrato_firmantes enable row level security;
drop policy if exists cf_admin on public.contrato_firmantes;
create policy cf_admin on public.contrato_firmantes for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
-- El inquilino ve a todos los que firman su contrato (enviado o firmado), para ver las firmas.
drop policy if exists cf_ver on public.contrato_firmantes;
create policy cf_ver on public.contrato_firmantes for select to authenticated
  using (public.soy_firmante(contrato_id)
         and exists (select 1 from public.contratos c where c.id = contrato_id and c.estado in ('enviado', 'firmado')));
grant select, insert, update, delete on public.contrato_firmantes to authenticated;
revoke all on public.contrato_firmantes from anon;

-- El inquilino ve los contratos en los que firma, no solo el que está a su nombre.
drop policy if exists con_ver on public.contratos;
create policy con_ver on public.contratos for select to authenticated
  using (estado in ('enviado', 'firmado') and (inquilino_id = public.mi_inquilino_id() or public.soy_firmante(id)));

-- ---------- Reglas que protegen las firmas ----------
-- · Solo firmar_contrato pone firmas.
-- · Solo se agregan o quitan inquilinos mientras el contrato es borrador.
create or replace function public.proteger_firmante() returns trigger
language plpgsql set search_path = public as $$
declare
  firmando boolean := coalesce(current_setting('arso.firmando', true), '') = '1';
  est text;
  inq record;
begin
  if coalesce(current_setting('arso.migrando', true), '') = '1' then return coalesce(new, old); end if;
  select estado into est from public.contratos where id = coalesce(new.contrato_id, old.contrato_id);
  if tg_op = 'DELETE' then
    if est is not null and est <> 'borrador' then raise exception 'Para quitar inquilinos, primero regresa el contrato a borrador.'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if est <> 'borrador' then raise exception 'Para agregar inquilinos, primero regresa el contrato a borrador.'; end if;
    select nombre, email into inq from public.inquilinos where id = new.inquilino_id;
    new.nombre := coalesce(inq.nombre, ''); new.email := lower(coalesce(inq.email, ''));
    new.firma_nombre := null; new.firma_imagen := null; new.firma_email := null; new.firma_ip := null;
    new.firma_navegador := null; new.firmado := null; new.huella := null;
    return new;
  end if;
  -- UPDATE
  if new.contrato_id is distinct from old.contrato_id or new.inquilino_id is distinct from old.inquilino_id then
    raise exception 'No se puede cambiar el inquilino de una firma.';
  end if;
  if not firmando then
    new.firma_nombre := old.firma_nombre; new.firma_imagen := old.firma_imagen; new.firma_email := old.firma_email;
    new.firma_ip := old.firma_ip; new.firma_navegador := old.firma_navegador; new.firmado := old.firmado; new.huella := old.huella;
    new.nombre := old.nombre; new.email := old.email;
  end if;
  return new;
end $$;
revoke all on function public.proteger_firmante() from public, anon, authenticated;
drop trigger if exists proteger_firmante on public.contrato_firmantes;
create trigger proteger_firmante before insert or update or delete on public.contrato_firmantes
  for each row execute function public.proteger_firmante();

-- Todo contrato nuevo tiene por lo menos a su inquilino como firmante.
create or replace function public.firmante_principal() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.contrato_firmantes (contrato_id, inquilino_id, orden) values (new.id, new.inquilino_id, 1) on conflict do nothing;
  return new;
end $$;
revoke all on function public.firmante_principal() from public, anon, authenticated;
drop trigger if exists firmante_principal on public.contratos;
create trigger firmante_principal after insert on public.contratos
  for each row execute function public.firmante_principal();

-- Si un contrato enviado regresa a borrador, las firmas parciales se borran (el texto puede cambiar).
create or replace function public.limpiar_firmas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.estado = 'borrador' and old.estado = 'enviado' then
    perform set_config('arso.firmando', '1', true);
    update public.contrato_firmantes set firma_nombre = null, firma_imagen = null, firma_email = null, firma_ip = null,
      firma_navegador = null, firmado = null, huella = null where contrato_id = new.id;
    perform set_config('arso.firmando', '0', true);
  end if;
  return new;
end $$;
revoke all on function public.limpiar_firmas() from public, anon, authenticated;
drop trigger if exists limpiar_firmas on public.contratos;
create trigger limpiar_firmas after update on public.contratos
  for each row execute function public.limpiar_firmas();

-- ---------- Crear un contrato con sus inquilinos (todo o nada) ----------
create or replace function public.crear_contrato(p_titulo text, p_texto text, p_inquilinos uuid[])
returns bigint language plpgsql set search_path = public as $$
declare cid bigint; n int := 0; x uuid;
begin
  if not public.es_admin() then raise exception 'Solo Arso Group puede crear contratos.'; end if;
  if coalesce(array_length(p_inquilinos, 1), 0) = 0 then raise exception 'Elige al menos un inquilino.'; end if;
  if array_length(p_inquilinos, 1) > 10 then raise exception 'Máximo 10 inquilinos por contrato.'; end if;
  insert into public.contratos (inquilino_id, titulo, texto) values (p_inquilinos[1], p_titulo, p_texto) returning id into cid;
  foreach x in array p_inquilinos loop
    n := n + 1;
    insert into public.contrato_firmantes (contrato_id, inquilino_id, orden) values (cid, x, n) on conflict do nothing;
  end loop;
  return cid;
end $$;
revoke all on function public.crear_contrato(text, text, uuid[]) from public, anon;
grant execute on function public.crear_contrato(text, text, uuid[]) to authenticated;

-- ---------- Firma de cada inquilino ----------
-- Guarda nombre, dibujo de la firma, fecha y hora, correo, IP y navegador, y la huella (SHA-256)
-- del texto exacto que leyó. Cuando firma el último, el contrato queda firmado.
create or replace function public.firmar_contrato(p_id bigint, p_nombre text, p_imagen text, p_huella text)
returns void language plpgsql security definer set search_path = public as $$
declare
  c    public.contratos%rowtype;
  f    public.contrato_firmantes%rowtype;
  yo   uuid := public.mi_inquilino_id();
  hdr  json;
  ip   text;
  nav  text;
  faltan int;
begin
  select * into c from public.contratos where id = p_id for update;
  if not found or yo is null then raise exception 'No se encontró el contrato.'; end if;
  select * into f from public.contrato_firmantes where contrato_id = p_id and inquilino_id = yo for update;
  if not found then raise exception 'No se encontró el contrato.'; end if;
  if c.estado <> 'enviado' then raise exception 'Este contrato no está listo para firmar.'; end if;
  if f.firmado is not null then raise exception 'Ya firmaste este contrato.'; end if;
  if encode(sha256(convert_to(c.texto, 'UTF8')), 'hex') <> coalesce(p_huella, '') then
    raise exception 'El contrato cambió. Recarga la página y léelo otra vez.';
  end if;
  if length(trim(coalesce(p_nombre, ''))) not between 2 and 200 then raise exception 'Escribe tu nombre completo.'; end if;
  if p_imagen is null or p_imagen not like 'data:image/png;base64,%' or length(p_imagen) > 400000 then
    raise exception 'Falta la firma.';
  end if;

  begin hdr := current_setting('request.headers', true)::json; exception when others then hdr := null; end;
  ip  := nullif(trim(split_part(coalesce(hdr->>'x-forwarded-for', ''), ',', 1)), '');
  nav := left(hdr->>'user-agent', 300);

  perform set_config('arso.firmando', '1', true);
  update public.contrato_firmantes set firmado = now(), firma_nombre = trim(p_nombre), firma_imagen = p_imagen,
    firma_email = public.mi_email(), huella = p_huella, firma_ip = ip, firma_navegador = nav
   where contrato_id = p_id and inquilino_id = yo;
  select count(*) into faltan from public.contrato_firmantes where contrato_id = p_id and firmado is null;
  if faltan = 0 then
    update public.contratos set estado = 'firmado', firmado = now(), huella = p_huella,
      firma_nombre = (select string_agg(firma_nombre, ' · ' order by orden) from public.contrato_firmantes where contrato_id = p_id),
      firma_email = public.mi_email(), firma_ip = ip, firma_navegador = nav
     where id = p_id;
  end if;
  perform set_config('arso.firmando', '0', true);
  perform public.avisar_firma_de(p_id, yo, faltan);
end $$;
revoke all on function public.firmar_contrato(bigint, text, text, text) from public, anon;
grant execute on function public.firmar_contrato(bigint, text, text, text) to authenticated;

-- ---------- Correos ----------
-- Manda un correo (si Resend está listo). Nunca detiene lo demás si falla.
create or replace function public.correo_contrato(p_para text, p_asunto text, p_texto text, p_html text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare clave text;
begin
  if to_regclass('public.avisos_config') is null or coalesce(p_para, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return false; end if;
  select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  if clave is null then return false; end if;
  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
    body    := jsonb_build_object('from', public.avisos_de(), 'to', jsonb_build_array(p_para),
                 'subject', p_asunto, 'text', p_texto, 'html', p_html));
  return true;
exception when others then
  return false;
end $$;
revoke all on function public.correo_contrato(text, text, text, text) from public, anon, authenticated;

create or replace function public.portal_contrato(p_id bigint) returns text
language plpgsql stable security definer set search_path = public as $$
declare portal text;
begin
  begin execute 'select portal_url from public.avisos_config where id = 1' into portal; exception when others then portal := null; end;
  return regexp_replace(coalesce(portal, ''), '[#?].*$', '') || '#contrato/' || p_id;
end $$;
revoke all on function public.portal_contrato(bigint) from public, anon, authenticated;

-- A un inquilino: "tienes un contrato para firmar".
create or replace function public.correo_para_firmar(p_contrato bigint, p_inquilino uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare f record; c record; url text; hola text; otros text;
begin
  select * into f from public.contrato_firmantes where contrato_id = p_contrato and inquilino_id = p_inquilino;
  select titulo into c from public.contratos where id = p_contrato;
  if f is null or c is null then return false; end if;
  url := public.portal_contrato(p_contrato);
  hola := split_part(coalesce(nullif(f.nombre, ''), 'inquilino'), ' ', 1);
  select string_agg(nombre, ', ' order by orden) into otros from public.contrato_firmantes where contrato_id = p_contrato and inquilino_id <> p_inquilino;
  return public.correo_contrato(f.email,
    '✍️ Tu contrato para firmar · Your lease to sign',
    'Hola ' || hola || E',\n\nArso Group te mandó el contrato "' || c.titulo || '" para firmar.'
      || case when otros is not null then ' También lo firman: ' || otros || '.' else '' end
      || E'\nEntra al portal, léelo y fírmalo: ' || url
      || E'\nSi es tu primera vez, toca "Crear o cambiar mi contraseña".\n\n'
      || 'Hi ' || hola || ', Arso Group sent you the lease "' || c.titulo || '" to sign.'
      || case when otros is not null then ' Also signing: ' || otros || '.' else '' end
      || E'\nOpen the portal, read it and sign it: ' || url
      || E'\nFirst time? Tap "Create or change my password".',
    public.correo_html('Tienes un contrato para firmar',
      'Hola ' || hola || E',\n\nArso Group te mandó el contrato "' || c.titulo || '" para firmar.'
        || case when otros is not null then ' También lo firman: ' || otros || '. Cada quien firma desde su propio portal.' else '' end
        || E'\n\nEntra al portal, léelo con calma y fírmalo. Si es tu primera vez, toca "Crear o cambiar mi contraseña".',
      'You have a lease to sign',
      'Hi ' || hola || E',\n\nArso Group sent you the lease "' || c.titulo || '" to sign.'
        || case when otros is not null then ' Also signing: ' || otros || '. Each person signs from their own portal.' else '' end
        || E'\n\nOpen the portal, read it carefully and sign it. First time? Tap "Create or change my password".',
      'Leer y firmar · Read and sign', url));
end $$;
revoke all on function public.correo_para_firmar(bigint, uuid) from public, anon, authenticated;

-- Al enviar el contrato: un correo separado a cada inquilino.
create or replace function public.avisar_contrato_enviado() returns trigger
language plpgsql security definer set search_path = public as $$
declare x record;
begin
  if new.estado = 'enviado' and old.estado is distinct from 'enviado' then
    for x in select inquilino_id from public.contrato_firmantes where contrato_id = new.id order by orden loop
      perform public.correo_para_firmar(new.id, x.inquilino_id);
    end loop;
  end if;
  return new;
exception when others then return new;
end $$;
revoke all on function public.avisar_contrato_enviado() from public, anon, authenticated;
drop trigger if exists avisar_contrato_enviado on public.contratos;
create trigger avisar_contrato_enviado after update on public.contratos
  for each row execute function public.avisar_contrato_enviado();

-- Reenviar el correo a un inquilino que no ha firmado (botón "Reenviar correo"). Solo Arso Group.
create or replace function public.reenviar_contrato(p_contrato bigint, p_inquilino uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'Solo Arso Group.'; end if;
  if not exists (select 1 from public.contratos where id = p_contrato and estado = 'enviado') then raise exception 'El contrato no está enviado.'; end if;
  if not exists (select 1 from public.contrato_firmantes where contrato_id = p_contrato and inquilino_id = p_inquilino and firmado is null) then
    raise exception 'Ese inquilino ya firmó.';
  end if;
  return public.correo_para_firmar(p_contrato, p_inquilino);
end $$;
revoke all on function public.reenviar_contrato(bigint, uuid) from public, anon;
grant execute on function public.reenviar_contrato(bigint, uuid) to authenticated;

-- Cuando alguien firma: aviso a Arso Group. Cuando firman todos: correo a cada inquilino.
create or replace function public.avisar_firma_de(p_contrato bigint, p_inquilino uuid, p_faltan int) returns void
language plpgsql security definer set search_path = public as $$
declare c record; f record; x record; url text; total int; hola text;
begin
  select id, titulo, firmado from public.contratos where id = p_contrato into c;
  select nombre, firmado from public.contrato_firmantes where contrato_id = p_contrato and inquilino_id = p_inquilino into f;
  select count(*) into total from public.contrato_firmantes where contrato_id = p_contrato;
  url := public.portal_contrato(p_contrato);
  -- A Arso Group
  perform public.correo_contrato(p.e,
    case when p_faltan = 0 then '✅ Contrato firmado por todos: ' || c.titulo
         else '✍️ ' || f.nombre || ' firmó (' || (total - p_faltan) || ' de ' || total || ')' end,
    f.nombre || ' firmó "' || c.titulo || '" el ' || to_char(f.firmado at time zone 'America/Phoenix', 'DD/MM/YYYY HH12:MI AM') || ' (hora de Arizona).'
      || case when p_faltan = 0 then E'\nYa firmaron todos. El contrato está completo.' else E'\nFaltan ' || p_faltan || ' por firmar.' end
      || E'\n\nVer el contrato: ' || url,
    public.correo_html(case when p_faltan = 0 then 'Contrato firmado por todos' else f.nombre || ' firmó su contrato' end,
      f.nombre || ' firmó "' || c.titulo || '" el ' || to_char(f.firmado at time zone 'America/Phoenix', 'DD/MM/YYYY HH12:MI AM') || ' (hora de Arizona).'
        || case when p_faltan = 0 then E'\n\nYa firmaron todos. El contrato está completo y ya no se puede cambiar.' else E'\n\nFaltan ' || p_faltan || ' por firmar.' end,
      null, null, 'Ver el contrato', url, null, null, null, false))
    from (select jsonb_array_elements_text(public.avisos_para()) e) p;
  -- A cada inquilino, cuando ya firmaron todos
  if p_faltan = 0 then
    for x in select nombre, email from public.contrato_firmantes where contrato_id = p_contrato order by orden loop
      hola := split_part(coalesce(nullif(x.nombre, ''), 'inquilino'), ' ', 1);
      perform public.correo_contrato(x.email,
        '✅ Tu contrato está firmado · Your lease is signed',
        'Hola ' || hola || E',\n\nYa firmaron todos el contrato "' || c.titulo || E'". Puedes verlo, imprimirlo o guardarlo en PDF en el portal: ' || url
          || E'\n\nHi ' || hola || ', everyone has signed the lease "' || c.titulo || E'". You can view, print or save it as a PDF in the portal: ' || url,
        public.correo_html('Tu contrato está firmado',
          'Hola ' || hola || E',\n\nYa firmaron todos el contrato "' || c.titulo || '". Guarda una copia: en el portal puedes verlo, imprimirlo o guardarlo en PDF.',
          'Your lease is signed',
          'Hi ' || hola || E',\n\nEveryone has signed the lease "' || c.titulo || '". Keep a copy: in the portal you can view, print or save it as a PDF.',
          'Ver mi contrato · View my lease', url));
    end loop;
  end if;
exception when others then
  null;
end $$;
revoke all on function public.avisar_firma_de(bigint, uuid, int) from public, anon, authenticated;

-- El aviso viejo (un correo cuando el contrato queda firmado) lo reemplaza avisar_firma_de.
drop trigger if exists avisar_firma on public.contratos;
