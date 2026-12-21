-- =====================================================================
-- Arso Group · Correos con diseño para inquilinos y solicitantes
-- Agrega tu logo, el monto en un cuadro y un botón a: recordatorios de renta,
-- recibos de servicios, inspecciones, avisos y confirmación de solicitudes.
-- Córrelo una vez en Supabase › SQL Editor. Se puede correr más de una vez.
-- (Lo mismo ya está dentro de avisos.sql, recordatorios.sql, servicios.sql,
--  inspecciones.sql, mantenimiento.sql y solicitudes.sql para instalaciones nuevas.)
-- =====================================================================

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

-- ---------- recordar_rentas (de recordatorios.sql) ----------
create or replace function public.recordar_rentas(p_hoy date default (now() at time zone 'America/Phoenix')::date)
returns integer language plpgsql security definer set search_path = public, extensions as $$
declare
  meses_es text[] := array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  meses_en text[] := array['January','February','March','April','May','June','July','August','September','October','November','December'];
  clave  text;
  v_correo text; v_portal text; v_remitente text; v_activo boolean := true;
  r      record;
  total  integer := 0;
  texto  text;
  asunto text;
  mes_es text; mes_en text; vence_es text; vence_en text; monto text;
  fijo text; diario text; limite_es text; limite_en text; total_txt text; regla_es text := ''; regla_en text := '';
  atrasos text := '';
  t_es text; t_en text; tit_es text; tit_en text; c_monto text; c_etq text; c_nota text;
begin
  if to_regclass('public.avisos_config') is not null then
    execute 'select correo, portal_url, remitente, recordatorios from public.avisos_config where id = 1'
      into v_correo, v_portal, v_remitente, v_activo;
  end if;
  if v_activo is false then return 0; end if;
  begin
    select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  exception when others then clave := null;
  end;

  for r in
    with meses as (
      select (date_trunc('month', p_hoy) + make_interval(months => n))::date as mes from generate_series(-1, 1) n
    ), venc as (
      select i.id, i.nombre, i.email, i.renta, i.cargo_tardio, i.cargo_diario, i.dias_gracia, m.mes,
             coalesce((select sum(p.monto) from public.pagos p where p.inquilino_id = i.id and p.mes = m.mes), 0) as abonado,
             make_date(extract(year from m.mes)::int, extract(month from m.mes)::int,
                       least(i.dia_pago, extract(day from (m.mes + interval '1 month - 1 day'))::int)) as vence,
             i.contrato_inicio, i.contrato_fin, i.creado
        from public.inquilinos i cross join meses m
       where i.activo and i.renta > 0
    )
    select v.*, case when v.vence - 3 = p_hoy then 'antes'
                     when v.vence + 1 = p_hoy then 'atraso' else 'cargo' end as tipo
      from venc v
     where (v.vence - 3 = p_hoy or v.vence + 1 = p_hoy
            or (v.vence + v.dias_gracia = p_hoy and v.dias_gracia > 1 and (v.cargo_tardio > 0 or v.cargo_diario > 0)))
       and not exists (select 1 from public.pagos p where p.inquilino_id = v.id and p.mes = v.mes and p.liquidado)
       and (v.contrato_inicio is null or v.contrato_inicio <= v.vence)
       and v.vence >= (v.creado at time zone 'America/Phoenix')::date
       and (v.contrato_fin is null or v.contrato_fin >= v.mes)
  loop
    insert into public.recordatorios (inquilino_id, mes, tipo, vence) values (r.id, r.mes, r.tipo, r.vence)
      on conflict (inquilino_id, mes, tipo) do nothing;
    if not found then continue; end if;   -- ya se mandó antes

    mes_es := meses_es[extract(month from r.mes)::int] || ' de ' || extract(year from r.mes)::int;
    mes_en := meses_en[extract(month from r.mes)::int] || ' ' || extract(year from r.mes)::int;
    vence_es := extract(day from r.vence)::int || ' de ' || meses_es[extract(month from r.vence)::int];
    vence_en := meses_en[extract(month from r.vence)::int] || ' ' || extract(day from r.vence)::int;
    monto := '$' || to_char(r.renta, 'FM999,999,990.00');
    if r.abonado > 0 then   -- ya abonó una parte: se le recuerda solo lo que falta
      monto := '$' || to_char(greatest(r.renta - r.abonado, 0), 'FM999,999,990.00');
    end if;
    fijo := '$' || to_char(r.cargo_tardio, 'FM999,999,990.00');
    diario := '$' || to_char(r.cargo_diario, 'FM999,999,990.00');
    total_txt := '$' || to_char(greatest(r.renta + r.cargo_tardio - r.abonado, 0), 'FM999,999,990.00');
    limite_es := extract(day from r.vence + r.dias_gracia - 1)::int || ' de ' || meses_es[extract(month from r.vence + r.dias_gracia - 1)::int];
    limite_en := meses_en[extract(month from r.vence + r.dias_gracia - 1)::int] || ' ' || extract(day from r.vence + r.dias_gracia - 1)::int;
    regla_es := ''; regla_en := '';
    if r.cargo_tardio > 0 or r.cargo_diario > 0 then
      regla_es := ' Si no la recibimos a más tardar el ' || limite_es || ', se cobrará un cargo por atraso de ' || fijo
               || case when r.cargo_diario > 0 then ' más ' || diario || ' por día' else '' end || '.';
      regla_en := ' If we do not receive it by ' || limite_en || ', a late fee of ' || fijo
               || case when r.cargo_diario > 0 then ' plus ' || diario || ' per day' else '' end || ' will be charged.';
    end if;

    if r.tipo = 'antes' then
      asunto := 'Recordatorio de renta · Rent reminder';
      tit_es := 'Tu renta vence pronto'; tit_en := 'Your rent is due soon';
      t_es := 'Recordatorio: tu renta de ' || mes_es || ' por ' || monto || ' vence el ' || vence_es || '. Puedes pagar desde el portal.';
      t_en := 'Reminder: your ' || mes_en || ' rent of ' || monto || ' is due on ' || vence_en || '. You can pay from the portal.';
      c_monto := monto; c_etq := 'Renta de ' || mes_es || ' · ' || mes_en || ' rent'; c_nota := 'Vence el ' || vence_es || ' · Due ' || vence_en;
    elsif r.tipo = 'atraso' then
      asunto := 'Renta pendiente · Rent past due';
      tit_es := 'No hemos recibido tu renta'; tit_en := 'We have not received your rent';
      t_es := 'Aviso: no hemos registrado tu renta de ' || mes_es || ' por ' || monto || ', que venció el ' || vence_es || '.' || regla_es || ' Si ya pagaste, ignora este mensaje.';
      t_en := 'Notice: we have not recorded your ' || mes_en || ' rent of ' || monto || ', which was due on ' || vence_en || '.' || regla_en || ' If you already paid, please ignore this message.';
      c_monto := monto; c_etq := 'Pendiente · Amount due'; c_nota := 'Venció el ' || vence_es || ' · Was due ' || vence_en;
      atrasos := atrasos || '• ' || r.nombre || ' · ' || monto || ' · venció el ' || vence_es
                 || coalesce(E'\n  ' || v_portal || '#inquilino/' || r.id, '') || E'\n';
    elsif r.tipo = 'cargo' then
      asunto := 'Cargo por atraso · Late fee';
      tit_es := 'Se aplicó un cargo por atraso'; tit_en := 'A late fee was added';
      t_es := 'Aviso: tu renta de ' || mes_es || ' sigue sin pagar, así que se aplicó un cargo por atraso de ' || fijo || '. Total pendiente hoy: ' || total_txt || '.'
             || case when r.cargo_diario > 0 then ' El cargo sube ' || diario || ' cada día hasta que recibamos tu pago.' else '' end
             || ' Si ya pagaste, ignora este mensaje.';
      t_en := 'Notice: your ' || mes_en || ' rent is still unpaid, so a late fee of ' || fijo || ' was added. Total due today: ' || total_txt || '.'
             || case when r.cargo_diario > 0 then ' The fee goes up ' || diario || ' each day until we receive your payment.' else '' end
             || ' If you already paid, please ignore this message.';
      c_monto := total_txt; c_etq := 'Total pendiente hoy · Total due today';
      c_nota := 'Incluye ' || fijo || ' de cargo por atraso · Includes a ' || fijo || ' late fee';
      atrasos := atrasos || '• ' || r.nombre || ' · cargo por atraso aplicado · total ' || total_txt
                 || coalesce(E'\n  ' || v_portal || '#inquilino/' || r.id, '') || E'\n';
    end if;
    texto := t_es || E'\n\n' || t_en;

    insert into public.mensajes (inquilino_id, de_admin, texto) values (r.id, true, texto);

    if clave is not null and coalesce(v_remitente, '') <> '' then
      begin
        perform net.http_post(
          url     := 'https://api.resend.com/emails',
          headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
          body    := jsonb_build_object(
            'from', v_remitente, 'to', jsonb_build_array(r.email), 'subject', asunto,
            'text', 'Hola ' || r.nombre || E',\n\n' || texto
                    || coalesce(E'\n\nPortal: ' || v_portal, '')
                    || E'\n\nNo respondas a este correo; escríbenos desde el portal. / Please do not reply to this email; message us from the portal.\n\nArso Group',
            'html', public.correo_html(tit_es, 'Hola ' || split_part(r.nombre, ' ', 1) || E',\n\n' || t_es, tit_en, 'Hi ' || split_part(r.nombre, ' ', 1) || E',\n\n' || t_en,
                                       'Pagar ahora · Pay now', v_portal, c_monto, c_etq, c_nota)));
        update public.recordatorios set correo = true where inquilino_id = r.id and mes = r.mes and tipo = r.tipo;
      exception when others then null;   -- si el correo falla, el mensaje en el portal ya quedó
      end;
    end if;
    total := total + 1;
  end loop;

  -- Lista de rentas atrasadas para Arso Group.
  if atrasos <> '' and clave is not null and v_correo is not null then
    begin
      perform net.http_post(
        url     := 'https://api.resend.com/emails',
        headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
        body    := jsonb_build_object(
          'from', public.avisos_de(), 'to', public.avisos_para(),
          'subject', 'Rentas atrasadas',
          'text', E'Estas rentas no están marcadas como pagadas:\n\n' || atrasos
                  || E'\nYa les mandamos un aviso en el portal. Si ya te pagaron, márcalo en Resumen.'));
    exception when others then null;
    end;
  end if;
  return total;
end $$;

-- ---------- avisar_servicio (de servicios.sql) ----------
create or replace function public.avisar_servicio() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  clave text; portal text; rem text;
  inq   record;
  s_es  text := case new.servicio when 'agua' then 'agua' when 'luz' then 'luz' when 'gas' then 'gas' when 'basura' then 'basura' when 'internet' then 'internet' else 'servicios' end;
  s_en  text := case new.servicio when 'agua' then 'water' when 'luz' then 'electricity' when 'gas' then 'gas' when 'basura' then 'trash' when 'internet' then 'internet' else 'utilities' end;
  m_es  text := (array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'])[extract(month from new.periodo)::int] || ' de ' || extract(year from new.periodo)::int;
  m_en  text := to_char(new.periodo, 'FMMonth YYYY');
  v_es  text := extract(day from new.vence)::int || ' de ' || (array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'])[extract(month from new.vence)::int];
  v_en  text := to_char(new.vence, 'FMMonth FMDD');
  pct   text := trim(to_char(new.porcentaje, 'FM990.##'));
  tot   text := '$' || to_char(new.total, 'FM999,990.00');
  mio   text := '$' || to_char(new.monto, 'FM999,990.00');
begin
  if to_regclass('public.avisos_config') is null then return new; end if;
  select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  execute 'select portal_url, remitente from public.avisos_config where id = 1' into portal, rem;
  if clave is null or coalesce(rem, '') = '' then return new; end if;
  select nombre, email into inq from public.inquilinos where id = new.inquilino_id;
  if inq.email is null then return new; end if;

  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'from', rem, 'to', jsonb_build_array(inq.email),
      'subject', 'Tu parte del recibo de ' || s_es || ': $' || to_char(new.monto, 'FM999,990.00') || ' · Your ' || s_en || ' bill share',
      'text', 'Hola ' || split_part(inq.nombre, ' ', 1) || E',\n\n'
        || 'Llegó el recibo de ' || s_es || ' (' || to_char(new.periodo, 'MM/YYYY') || ') por $' || to_char(new.total, 'FM999,990.00') || '. '
        || 'Tu parte (' || trim(to_char(new.porcentaje, 'FM990.##')) || '%) es $' || to_char(new.monto, 'FM999,990.00')
        || ' y vence el ' || to_char(new.vence, 'DD/MM/YYYY') || E'. Puedes ver el recibo en el portal.\n\n'
        || 'Hi ' || split_part(inq.nombre, ' ', 1) || ', the ' || s_en || ' bill (' || to_char(new.periodo, 'MM/YYYY') || ') was $' || to_char(new.total, 'FM999,990.00')
        || '. Your share (' || trim(to_char(new.porcentaje, 'FM990.##')) || '%) is $' || to_char(new.monto, 'FM999,990.00')
        || ', due ' || to_char(new.vence, 'MM/DD/YYYY') || E'. You can see the bill in the portal.\n\n'
        || coalesce(portal, ''),
      'html', public.correo_html(
        'Tu parte del recibo de ' || s_es,
        'Hola ' || split_part(inq.nombre, ' ', 1) || E',\n\n' || 'Llegó el recibo de ' || s_es || ' de ' || m_es || ' por ' || tot || '. A ti te toca el ' || pct || '%. Puedes ver el recibo y pagar desde el portal.',
        'Your share of the ' || s_en || ' bill',
        'Hi ' || split_part(inq.nombre, ' ', 1) || E',\n\n' || 'The ' || s_en || ' bill for ' || m_en || ' was ' || tot || '. Your share is ' || pct || '%. You can see the bill and pay from the portal.',
        'Ver mi recibo · View bill', portal,
        mio, 'Tu parte (' || pct || '% de ' || tot || ') · Your share', 'Vence el ' || v_es || ' · Due ' || v_en)));
  return new;
exception when others then
  return new;
end $$;

-- ---------- avisar_inspeccion (de inspecciones.sql) ----------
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

-- ---------- mandar_anuncio (de mantenimiento.sql) ----------
create or replace function public.mandar_anuncio() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  clave text; portal text; rem text;
  lote  jsonb;
  n     int;
begin
  if not new.por_correo or to_regclass('public.avisos_config') is null then return new; end if;
  select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  execute 'select portal_url, remitente from public.avisos_config where id = 1' into portal, rem;
  if clave is null or coalesce(rem, '') = '' then return new; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'from', rem, 'to', jsonb_build_array(i.email),
           'subject', new.titulo || case when new.titulo_en <> '' then ' · ' || new.titulo_en else '' end,
           'text', 'Hola ' || split_part(i.nombre, ' ', 1) || E',\n\n' || new.texto
                   || case when new.texto_en <> '' then E'\n\n— English —\n' || new.texto_en else '' end
                   || E'\n\nArso Group\n' || coalesce(portal, ''),
           'html', public.correo_html(new.titulo, 'Hola ' || split_part(i.nombre, ' ', 1) || E',\n\n' || new.texto,
                                      nullif(new.titulo_en, ''), case when new.texto_en <> '' then 'Hi ' || split_part(i.nombre, ' ', 1) || E',\n\n' || new.texto_en end,
                                      'Abrir el portal · Open portal', portal))), '[]'::jsonb), count(*)
    into lote, n
    from (select email, nombre from public.inquilinos
           where activo and (new.propiedad_id is null or propiedad_id = new.propiedad_id)
           order by nombre limit 100) i;
  if n = 0 then return new; end if;

  perform net.http_post(
    url     := 'https://api.resend.com/emails/batch',
    headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
    body    := lote);
  update public.anuncios set enviados = n where id = new.id;
  return new;
exception when others then
  return new;
end $$;

-- ---------- avisar_solicitud (de solicitudes.sql) ----------
create or replace function public.avisar_solicitud() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  clave  text;
  cfg    record;
  rem    text;
  enlace text;
begin
  begin
    select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  exception when others then clave := null;
  end;
  if clave is null or to_regclass('public.avisos_config') is null then return new; end if;
  if (select count(*) from public.solicitudes where creado > now() - interval '1 hour') > 30 then return new; end if;
  execute 'select correo, portal_url from public.avisos_config where id = 1' into cfg;
  begin
    execute 'select remitente from public.avisos_config where id = 1' into rem;
  exception when undefined_column then rem := null;
  end;
  enlace := coalesce(cfg.portal_url, '') || '#solicitud-ver/' || new.id;

  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'from',    public.avisos_de(),
      'to',      public.avisos_para(),
      'subject', 'Nueva solicitud de renta · ' || new.nombre,
      'text',    new.nombre || ' mandó una solicitud'
                 || case when new.unidad_texto <> '' then ' para ' || new.unidad_texto else '' end || E'.\n\n'
                 || 'Teléfono: ' || new.telefono || E'\nCorreo: ' || new.email
                 || coalesce(E'\nIngreso mensual: $' || to_char(new.ingreso_mensual, 'FM999,999,990.00'), '')
                 || E'\nDocumentos: ' || cardinality(new.documentos)
                 || case when new.desalojo_previo then E'\n⚠️ Dice que SÍ ha tenido un desalojo: ' || new.desalojo_explicacion
                         when new.desalojo_previo is false then E'\nDesalojos previos: dice que no' else '' end
                 || E'\n\nVer la solicitud: ' || enlace));

  if coalesce(trim(rem), '') <> ''
     and (select count(*) from public.solicitudes where lower(email) = lower(new.email) and creado > now() - interval '1 day') <= 2 then
    perform net.http_post(
      url     := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
      body    := jsonb_build_object(
        'from', rem, 'to', jsonb_build_array(new.email),
        'subject', 'Recibimos tu solicitud · We received your application',
        'text', 'Hola ' || new.nombre || E',\n\nRecibimos tu solicitud de renta'
                || case when new.unidad_texto <> '' then ' para ' || new.unidad_texto else '' end
                || E'. La vamos a revisar y te contactaremos pronto.\n\n'
                || 'We received your rental application'
                || case when new.unidad_texto <> '' then ' for ' || new.unidad_texto else '' end
                || E'. We will review it and contact you soon.\n\nArso Group',
        'html', public.correo_html(
          'Recibimos tu solicitud',
          'Hola ' || split_part(new.nombre, ' ', 1) || E',\n\n' || 'Gracias por mandar tu solicitud de renta'
            || case when new.unidad_texto <> '' then ' para ' || new.unidad_texto else '' end
            || '. La vamos a revisar y te contactaremos pronto. No tienes que hacer nada más por ahora.',
          'We received your application',
          'Hi ' || split_part(new.nombre, ' ', 1) || E',\n\n' || 'Thank you for your rental application'
            || case when new.unidad_texto <> '' then ' for ' || new.unidad_texto else '' end
            || '. We will review it and contact you soon. There is nothing else you need to do for now.',
          'Ver más casas · See more homes', regexp_replace(coalesce(cfg.portal_url, ''), '[#?].*$', '') || case when right(regexp_replace(coalesce(cfg.portal_url, ''), '[#?].*$', ''), 1) = '/' then '' else '/' end || 'rentas/',
          null, null, null, false)));
  end if;
  return new;
exception when others then
  return new;   -- un correo que falla nunca debe impedir que llegue la solicitud
end $$;
