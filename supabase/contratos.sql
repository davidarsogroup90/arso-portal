-- =====================================================================
-- Arso Group · Contratos para firmar
-- Plantillas de contrato editables y contratos que el inquilino firma
-- en el portal. Un contrato firmado ya no se puede cambiar ni borrar.
-- Necesita: schema.sql y propiedades.sql.
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

-- ---------- Plantillas ----------
create table if not exists public.plantillas (
  id            bigint generated always as identity primary key,
  nombre        text not null check (length(trim(nombre)) between 1 and 200),
  propiedad_id  bigint references public.propiedades(id) on delete set null,
  texto         text not null default '' check (length(texto) <= 300000),
  valores       jsonb not null default '{}'::jsonb,
  actualizado   timestamptz not null default now()
);

alter table public.plantillas enable row level security;
drop policy if exists pla_admin on public.plantillas;
create policy pla_admin on public.plantillas for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

-- ---------- Contratos ----------
create table if not exists public.contratos (
  id               bigint generated always as identity primary key,
  inquilino_id     uuid not null references public.inquilinos(id) on delete restrict,
  titulo           text not null check (length(trim(titulo)) between 1 and 200),
  texto            text not null check (length(texto) between 1 and 300000),
  estado           text not null default 'borrador' check (estado in ('borrador', 'enviado', 'firmado')),
  arrendador_firma text check (length(arrendador_firma) <= 200),
  enviado          timestamptz,
  firma_nombre     text,
  firma_imagen     text,
  firma_email      text,
  firma_ip         text,
  firma_navegador  text,
  firmado          timestamptz,
  huella           text,
  creado           timestamptz not null default now()
);
create index if not exists contratos_inq_idx on public.contratos (inquilino_id, creado desc);

alter table public.contratos enable row level security;
drop policy if exists con_admin on public.contratos;
create policy con_admin on public.contratos for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
-- El inquilino solo ve sus contratos ya enviados o firmados (nunca borradores).
drop policy if exists con_ver on public.contratos;
create policy con_ver on public.contratos for select to authenticated
  using (inquilino_id = public.mi_inquilino_id() and estado in ('enviado', 'firmado'));

grant select, insert, update, delete on public.plantillas, public.contratos to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.plantillas, public.contratos from anon;

-- ---------- Reglas que protegen la firma ----------
-- · Solo la función firmar_contrato puede marcar un contrato como firmado.
-- · Un contrato firmado no se puede cambiar ni borrar.
-- · Mientras está enviado, el texto no se puede cambiar (primero vuelve a borrador).
create or replace function public.proteger_contrato() returns trigger
language plpgsql set search_path = public as $$
declare firmando boolean := coalesce(current_setting('arso.firmando', true), '') = '1';
begin
  if tg_op = 'DELETE' then
    if old.estado = 'firmado' then raise exception 'Un contrato firmado no se puede borrar.'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if new.estado = 'firmado' then raise exception 'Un contrato nuevo no puede estar firmado.'; end if;
    new.firma_nombre := null; new.firma_imagen := null; new.firma_email := null; new.firma_ip := null;
    new.firma_navegador := null; new.firmado := null; new.huella := null;
    if new.estado = 'enviado' then new.enviado := now(); end if;
    return new;
  end if;
  -- UPDATE
  if old.estado = 'firmado' then raise exception 'Un contrato firmado no se puede cambiar.'; end if;
  if not firmando then
    if new.estado = 'firmado' then raise exception 'Solo el inquilino puede firmar.'; end if;
    new.firma_nombre := old.firma_nombre; new.firma_imagen := old.firma_imagen; new.firma_email := old.firma_email;
    new.firma_ip := old.firma_ip; new.firma_navegador := old.firma_navegador; new.firmado := old.firmado; new.huella := old.huella;
    if old.estado = 'enviado' and new.estado = 'enviado' and new.texto is distinct from old.texto then
      raise exception 'Para cambiar el texto, primero regresa el contrato a borrador.';
    end if;
  end if;
  if new.inquilino_id is distinct from old.inquilino_id then raise exception 'No se puede cambiar el inquilino de un contrato.'; end if;
  if new.estado = 'enviado' and old.estado <> 'enviado' then new.enviado := now(); end if;
  return new;
end $$;

drop trigger if exists proteger_contrato on public.contratos;
create trigger proteger_contrato before insert or update or delete on public.contratos
  for each row execute function public.proteger_contrato();

-- ---------- Firma del inquilino ----------
-- Guarda nombre, dibujo de la firma, fecha y hora, correo, IP y navegador,
-- más la huella (SHA-256) del texto exacto que el inquilino leyó.
create or replace function public.firmar_contrato(p_id bigint, p_nombre text, p_imagen text, p_huella text)
returns void language plpgsql security definer set search_path = public as $$
declare
  c   public.contratos%rowtype;
  hdr json;
begin
  select * into c from public.contratos where id = p_id for update;
  if not found or c.inquilino_id is distinct from public.mi_inquilino_id() then
    raise exception 'No se encontró el contrato.';
  end if;
  if c.estado <> 'enviado' then raise exception 'Este contrato no está listo para firmar.'; end if;
  if encode(sha256(convert_to(c.texto, 'UTF8')), 'hex') <> coalesce(p_huella, '') then
    raise exception 'El contrato cambió. Recarga la página y léelo otra vez.';
  end if;
  if length(trim(coalesce(p_nombre, ''))) not between 2 and 200 then raise exception 'Escribe tu nombre completo.'; end if;
  if p_imagen is null or p_imagen not like 'data:image/png;base64,%' or length(p_imagen) > 400000 then
    raise exception 'Falta la firma.';
  end if;

  begin hdr := current_setting('request.headers', true)::json; exception when others then hdr := null; end;

  perform set_config('arso.firmando', '1', true);
  update public.contratos set
    estado = 'firmado', firmado = now(), firma_nombre = trim(p_nombre), firma_imagen = p_imagen,
    firma_email = public.mi_email(), huella = p_huella,
    firma_ip = nullif(trim(split_part(coalesce(hdr->>'x-forwarded-for', ''), ',', 1)), ''),
    firma_navegador = left(hdr->>'user-agent', 300)
  where id = p_id;
  perform set_config('arso.firmando', '0', true);
end $$;

revoke all on function public.firmar_contrato(bigint, text, text, text) from public, anon;
grant execute on function public.firmar_contrato(bigint, text, text, text) to authenticated;
revoke all on function public.proteger_contrato() from public, anon, authenticated;

-- ---------- Aviso por correo cuando el inquilino firma ----------
-- Usa la clave de Resend y el correo de avisos.sql. Si no están, no hace nada.
create or replace function public.avisar_firma() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  clave text;
  cfg   record;
  inq   record;
begin
  if not (new.estado = 'firmado' and old.estado is distinct from 'firmado') then return new; end if;
  if to_regclass('public.avisos_config') is null then return new; end if;
  select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  execute 'select correo, portal_url from public.avisos_config where id = 1' into cfg;
  if clave is null or cfg.correo is null then return new; end if;
  select nombre, propiedad into inq from public.inquilinos where id = new.inquilino_id;

  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'from',    'Portal Arso Group <onboarding@resend.dev>',
      'to',      jsonb_build_array(cfg.correo),
      'subject', '✍️ ' || inq.nombre || ' firmó su contrato',
      'text',    inq.nombre || ' · ' || coalesce(nullif(inq.propiedad, ''), 'sin propiedad') || E'\n\n'
                 || 'Firmó "' || new.titulo || '" el ' || to_char(new.firmado at time zone 'America/Phoenix', 'DD/MM/YYYY HH12:MI AM')
                 || E' (hora de Arizona).\n\nVer el contrato: ' || cfg.portal_url || '#contrato/' || new.id
    )
  );
  return new;
exception when others then
  return new;
end $$;

revoke all on function public.avisar_firma() from public, anon, authenticated;
drop trigger if exists avisar_firma on public.contratos;
create trigger avisar_firma after update on public.contratos
  for each row execute function public.avisar_firma();
