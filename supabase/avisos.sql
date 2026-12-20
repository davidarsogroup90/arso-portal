-- =====================================================================
-- Arso Group · Avisos por correo a Arso Group
-- Te manda un correo cuando un inquilino escribe un mensaje o un reporte.
-- Usa Resend (resend.com) para enviar. Cómo usarlo: ver GUIA.md, "Avisos por correo".
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

create extension if not exists pg_net with schema extensions;

-- A dónde mandar los avisos y la dirección del portal (una sola fila).
create table if not exists public.avisos_config (
  id          int primary key default 1 check (id = 1),
  correo      text not null,
  portal_url  text not null
);
alter table public.avisos_config enable row level security;
revoke all on public.avisos_config from anon, authenticated;

create or replace function public.avisar_arso() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  clave   text;
  cfg     public.avisos_config%rowtype;
  inq     record;
  asunto  text;
  cuerpo  text;
  enlace  text;
begin
  select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  select * into cfg from public.avisos_config where id = 1;
  if clave is null or cfg.correo is null then return new; end if;

  select nombre, propiedad into inq from public.inquilinos where id = new.inquilino_id;

  if tg_table_name = 'mensajes' then
    if new.de_admin then return new; end if;
    -- Si el mismo inquilino escribió hace menos de 10 minutos, ya avisamos.
    if exists (select 1 from public.mensajes m
               where m.inquilino_id = new.inquilino_id and not m.de_admin
                 and m.id <> new.id and m.creado > now() - interval '10 minutes') then
      return new;
    end if;
    asunto := 'Mensaje de ' || inq.nombre;
    cuerpo := new.texto;
    enlace := cfg.portal_url || '#inquilino/' || new.inquilino_id;
  else
    asunto := case when new.urgente then '🚨 URGENTE · Reporte de ' else 'Reporte de mantenimiento de ' end || inq.nombre;
    cuerpo := new.descripcion || case when new.foto is not null then E'\n\n(Incluye foto)' else '' end;
    enlace := cfg.portal_url || '#reporte/' || new.id;
  end if;

  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'from',    'Portal Arso Group <onboarding@resend.dev>',
      'to',      jsonb_build_array(cfg.correo),
      'subject', asunto,
      'text',    inq.nombre || ' · ' || coalesce(nullif(inq.propiedad, ''), 'sin propiedad') || E'\n\n'
                 || cuerpo || E'\n\nAbrir en el portal: ' || enlace
    )
  );
  return new;
exception when others then
  -- Un aviso que falla nunca debe impedir que el inquilino envíe su mensaje.
  return new;
end $$;

revoke all on function public.avisar_arso() from public, anon, authenticated;

drop trigger if exists avisar_mensaje on public.mensajes;
create trigger avisar_mensaje after insert on public.mensajes
  for each row execute function public.avisar_arso();

drop trigger if exists avisar_reporte on public.reportes;
create trigger avisar_reporte after insert on public.reportes
  for each row execute function public.avisar_arso();
