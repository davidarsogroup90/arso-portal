-- =====================================================================
-- Arso Group · Recordatorios de renta
-- Todos los días a las 8 am (Arizona) revisa a los inquilinos activos:
--   · 3 días antes de su día de pago: recordatorio.
--   · 1 día después, si el pago no está marcado: aviso de atraso.
--   · Al terminar los días de gracia, si sigue sin pago: aviso de cargo por atraso.
-- Cargo por atraso (por inquilino, se cambia en el portal): después de los días de gracia
-- se suma el cargo fijo y luego el cargo por día, hasta que se marque el pago.
-- El recordatorio llega como mensaje en el portal del inquilino.
-- Si configuras un remitente con tu dominio (ver abajo), también le llega por correo.
-- A Arso Group le llega la lista de rentas atrasadas.
-- Necesita: schema.sql, avisos.sql y documentos.sql.
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

-- Remitente para correos a inquilinos (vacío = solo mensaje en el portal).
alter table if exists public.avisos_config add column if not exists remitente text;
alter table if exists public.avisos_config add column if not exists recordatorios boolean not null default true;

-- Cargo por atraso de cada inquilino (como dice el contrato: 5 días de gracia, $75 y $15 por día).
alter table public.inquilinos add column if not exists cargo_tardio numeric(10,2) not null default 75 check (cargo_tardio >= 0);
alter table public.inquilinos add column if not exists cargo_diario numeric(10,2) not null default 15 check (cargo_diario >= 0);
alter table public.inquilinos add column if not exists dias_gracia int not null default 5 check (dias_gracia between 0 and 28);
-- Parte de cada pago que fue cargo por atraso (0 si no hubo o se perdonó).
alter table public.pagos add column if not exists cargo numeric(10,2) not null default 0 check (cargo >= 0);
-- Con pagos parciales (pagos.sql) un mes está pagado cuando tiene una fila "liquidado".
alter table public.pagos add column if not exists liquidado boolean not null default true;

-- Registro de recordatorios enviados (evita mandar el mismo dos veces).
create table if not exists public.recordatorios (
  id            bigint generated always as identity primary key,
  inquilino_id  uuid not null references public.inquilinos(id) on delete cascade,
  mes           date not null check (extract(day from mes) = 1),
  tipo          text not null check (tipo in ('antes', 'atraso', 'cargo')),
  vence         date not null,
  correo        boolean not null default false,
  enviado       timestamptz not null default now(),
  unique (inquilino_id, mes, tipo)
);
alter table public.recordatorios drop constraint if exists recordatorios_tipo_check;
alter table public.recordatorios add constraint recordatorios_tipo_check check (tipo in ('antes', 'atraso', 'cargo'));
create index if not exists recordatorios_fecha_idx on public.recordatorios (enviado desc);

alter table public.recordatorios enable row level security;
drop policy if exists rec_admin on public.recordatorios;
create policy rec_admin on public.recordatorios for select to authenticated using (public.es_admin());
grant select on public.recordatorios to authenticated;
revoke all on public.recordatorios from anon;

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

revoke all on function public.recordar_rentas(date) from public, anon, authenticated;

-- Todos los días a las 8:05 am de Arizona (15:05 UTC).
create extension if not exists pg_cron;
select cron.schedule('recordar-rentas', '5 15 * * *', 'select public.recordar_rentas()');
