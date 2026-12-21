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

-- Para quién son los avisos: uno o varios correos en avisos_config.correo, separados por comas.
create or replace function public.avisos_para() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(distinct lower(trim(x))), '[]'::jsonb)
    from public.avisos_config c, unnest(string_to_array(c.correo, ',')) x
   where c.id = 1 and trim(x) like '%_@_%'
$$;
-- Desde qué dirección salen: con tu dominio verificado en Resend (remitente) se puede mandar a cualquier correo;
-- sin dominio, Resend solo deja mandar al correo de tu cuenta.
create or replace function public.avisos_de() returns text
language plpgsql stable security definer set search_path = public as $$
declare v text;
begin
  begin
    execute 'select remitente from public.avisos_config where id = 1' into v;
  exception when undefined_column then v := null;
  end;
  if coalesce(trim(v), '') = '' then return 'Portal Arso Group <onboarding@resend.dev>'; end if;
  -- "Arso Group <avisos@tudominio.com>" -> "Portal Arso Group <avisos@tudominio.com>"
  return 'Portal Arso Group <' || coalesce(substring(v from '<([^>]+)>'), trim(v)) || '>';
end $$;
revoke all on function public.avisos_para() from public, anon, authenticated;
revoke all on function public.avisos_de() from public, anon, authenticated;

-- ---------- Plantilla de los correos (con logo, monto y botón) ----------
-- Todo el texto que recibe se escapa, así que un nombre o un aviso nunca puede meter código en el correo.
create or replace function public.html_esc(t text) returns text
language sql immutable set search_path = public as $$
  select replace(replace(replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;')
$$;
-- Párrafos separados por una línea vacía; un salto de línea simple se respeta.
create or replace function public.html_parrafos(t text, estilo text) returns text
language sql immutable set search_path = public as $$
  select coalesce(string_agg('<p style="' || estilo || '">' || replace(public.html_esc(trim(p)), E'\n', '<br>') || '</p>', '' order by n), '')
    from unnest(string_to_array(replace(coalesce(t, ''), E'\r', ''), E'\n\n')) with ordinality as x(p, n)
   where trim(p) <> ''
$$;
create or replace function public.correo_html(
  titulo_es text, cuerpo_es text, titulo_en text, cuerpo_en text,
  boton text default null, url text default null,
  monto text default null, monto_etq text default null, monto_nota text default null,
  para_inquilino boolean default true
) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  portal text; base text; logo text; caja text := ''; btn text := ''; ingles text := ''; pie text;
  fuente constant text := 'font-family:Arial,Helvetica,sans-serif;';
begin
  begin
    execute 'select portal_url from public.avisos_config where id = 1' into portal;
  exception when others then portal := null;
  end;
  if portal !~ '^https://[^\s"<>]+$' then portal := null; end if;
  base := regexp_replace(coalesce(portal, ''), '[#?].*$', '');
  base := case when base = '' then null when right(base, 1) = '/' then base else base || '/' end;

  logo := case when base is not null
    then '<img src="' || public.html_esc(base) || 'img/logo-horizontal-claro.png" width="170" alt="Arso Group" style="display:block;width:170px;max-width:60%;height:auto;border:0;color:#ffffff;' || fuente || 'font-size:22px;font-weight:bold">'
    else '<span style="' || fuente || 'font-size:22px;font-weight:bold;color:#ffffff;letter-spacing:.04em">ARSO GROUP</span>' end;

  if coalesce(monto, '') <> '' then
    caja := '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;background:#F6F5F1;border-radius:12px;margin:4px 0 22px"><tr><td style="padding:18px 20px;' || fuente || '">'
      || case when coalesce(monto_etq, '') <> '' then '<div style="font-size:14px;color:#5A6270;margin-bottom:4px">' || public.html_esc(monto_etq) || '</div>' else '' end
      || '<div style="font-size:32px;line-height:1.15;font-weight:bold;color:#1C2430">' || public.html_esc(monto) || '</div>'
      || case when coalesce(monto_nota, '') <> '' then '<div style="font-size:14px;color:#5A6270;margin-top:6px">' || public.html_esc(monto_nota) || '</div>' else '' end
      || '</td></tr></table>';
  end if;

  if coalesce(boton, '') <> '' and url ~ '^https://[^\s"<>]+$' then
    btn := '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 6px"><tr><td style="background:#F2B45A;border-radius:10px">'
      || '<a href="' || public.html_esc(url) || '" style="display:inline-block;padding:14px 26px;' || fuente || 'font-size:16px;font-weight:bold;color:#1C2430;text-decoration:none;border-radius:10px">'
      || public.html_esc(boton) || '</a></td></tr></table>';
  end if;

  if coalesce(titulo_en, '') <> '' or coalesce(cuerpo_en, '') <> '' then
    ingles := '<div style="border-top:1px solid #E3E1DA;margin:28px 0 18px;font-size:0;line-height:0">&nbsp;</div>'
      || '<div style="' || fuente || 'font-size:12px;letter-spacing:.08em;font-weight:bold;color:#5A6270;margin:0 0 8px">ENGLISH</div>'
      || case when coalesce(titulo_en, '') <> '' then '<div style="' || fuente || 'font-size:18px;line-height:1.3;font-weight:bold;color:#1C2430;margin:0 0 10px">' || public.html_esc(titulo_en) || '</div>' else '' end
      || public.html_parrafos(cuerpo_en, fuente || 'margin:0 0 12px;font-size:15px;line-height:1.55;color:#5A6270');
  end if;

  pie := case when para_inquilino
    then 'No respondas a este correo; escríbenos desde el portal.<br>Please do not reply to this email; message us from the portal.'
    else 'Gracias por tu interés. · Thank you for your interest.' end
    || '<br><br><b style="color:#1C2430">Arso Group</b>'
    || case when base is not null then ' · <a href="' || public.html_esc(base) || '" style="color:#3B7A44;text-decoration:none">' || public.html_esc(regexp_replace(regexp_replace(base, '^https://(www\.)?', ''), '/$', '')) || '</a>' else '' end;

  return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' || public.html_esc(titulo_es) || '</title>'
    || '<style>@media (max-width:480px){.arso-c{padding:22px 18px !important}.arso-h{padding:18px !important}}</style></head>'
    || '<body style="margin:0;padding:0;background:#F6F5F1">'
    || '<div style="display:none;max-height:0;overflow:hidden;opacity:0">' || public.html_esc(left(regexp_replace(coalesce(cuerpo_es, ''), '\s+', ' ', 'g'), 140)) || '</div>'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F5F1"><tr><td align="center" style="padding:24px 12px">'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;border-collapse:separate">'
    || '<tr><td class="arso-h" style="background:#1C2430;border-radius:14px 14px 0 0;padding:20px 28px">' || logo || '</td></tr>'
    || '<tr><td class="arso-c" style="background:#ffffff;border:1px solid #E3E1DA;border-top:0;border-radius:0 0 14px 14px;padding:28px">'
    || '<div style="' || fuente || 'font-size:23px;line-height:1.3;font-weight:bold;color:#1C2430;margin:0 0 16px">' || public.html_esc(titulo_es) || '</div>'
    || public.html_parrafos(cuerpo_es, fuente || 'margin:0 0 14px;font-size:16px;line-height:1.55;color:#1C2430')
    || caja || btn || ingles
    || '</td></tr>'
    || '<tr><td style="padding:18px 28px 8px;text-align:center;' || fuente || 'font-size:12px;line-height:1.6;color:#5A6270">' || pie || '</td></tr>'
    || '</table></td></tr></table></body></html>';
end $$;
revoke all on function public.correo_html(text, text, text, text, text, text, text, text, text, boolean) from public, anon, authenticated;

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
      'from',    public.avisos_de(),
      'to',      public.avisos_para(),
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
