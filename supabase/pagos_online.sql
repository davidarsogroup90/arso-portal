-- =====================================================================
-- Arso Group · Pagos en línea (Stripe) y avisos de pago por Zelle o transferencia
-- Córrelo una vez en Supabase › SQL Editor. Se puede correr más de una vez.
-- Necesita: schema.sql, pagos.sql, avisos.sql y servicios.sql.
-- Cómo activarlo: ver GUIA.md, "Pagos en línea".
-- =====================================================================

-- ---------- Configuración (una sola fila) ----------
-- Los datos de Zelle y de la cuenta solo los ven tú y tus inquilinos activos, ya dentro del portal.
create table if not exists public.pago_config (
  id            int primary key default 1 check (id = 1),
  online        boolean not null default false,          -- mostrar "Pagar con tarjeta / con cuenta bancaria"
  pct_tarjeta   numeric(5,2) not null default 3.00 check (pct_tarjeta between 0 and 3),
  pct_banco     numeric(5,2) not null default 0.80 check (pct_banco between 0 and 3),
  tope_banco    numeric(8,2) not null default 5.00 check (tope_banco >= 0 and tope_banco <= 100),
  zelle_nombre  text not null default '' check (length(zelle_nombre) <= 120),
  zelle_dato    text not null default '' check (length(zelle_dato) <= 120),     -- correo o teléfono de Zelle
  banco_nombre  text not null default '' check (length(banco_nombre) <= 120),
  banco_titular text not null default '' check (length(banco_titular) <= 120),
  banco_ruta    text not null default '' check (banco_ruta ~ '^[0-9]{0,9}$'),
  banco_cuenta  text not null default '' check (banco_cuenta ~ '^[0-9]{0,17}$'),
  instrucciones text not null default '' check (length(instrucciones) <= 500),
  actualizado   timestamptz not null default now()
);
insert into public.pago_config (id) values (1) on conflict (id) do nothing;
alter table public.pago_config enable row level security;
drop policy if exists pcfg_ver on public.pago_config;
create policy pcfg_ver on public.pago_config for select to authenticated
  using (public.es_admin() or public.mi_inquilino_id() is not null);
drop policy if exists pcfg_admin on public.pago_config;
create policy pcfg_admin on public.pago_config for update to authenticated
  using (public.es_admin()) with check (public.es_admin());
grant select, update on public.pago_config to authenticated;
revoke all on public.pago_config from anon;

-- ---------- Pagos en línea (los crea y los cierra el servidor, nunca el navegador) ----------
-- detalle: qué cubre el pago, calculado por el servidor al abrirlo:
--   {"renta": [{"mes": "2027-01-01", "monto": 1875, "cargo": 75, "liquidado": true}], "servicios": [{"cobro_id": 3, "monto": 42.25}]}
create table if not exists public.pagos_online (
  id            uuid primary key default gen_random_uuid(),
  inquilino_id  uuid not null references public.inquilinos(id) on delete cascade,
  metodo        text not null check (metodo in ('tarjeta', 'banco')),
  deuda         numeric(10,2) not null check (deuda > 0),
  fee           numeric(10,2) not null default 0 check (fee >= 0),
  total         numeric(10,2) not null,
  detalle       jsonb not null,
  sesion        text unique,
  estado        text not null default 'abierto' check (estado in ('abierto', 'procesando', 'pagado', 'fallido', 'vencido')),
  grupo         uuid,
  creado        timestamptz not null default now(),
  pagado        timestamptz
);
create index if not exists pagos_online_inq_idx on public.pagos_online (inquilino_id, creado desc);
alter table public.pagos_online enable row level security;
drop policy if exists ponl_ver on public.pagos_online;
create policy ponl_ver on public.pagos_online for select to authenticated
  using (public.es_admin() or inquilino_id = public.mi_inquilino_id());
grant select on public.pagos_online to authenticated;
revoke insert, update, delete on public.pagos_online from authenticated;
revoke all on public.pagos_online from anon;

-- Anota el pago en "pagos" y "servicio_pagos" con lo que dice el detalle. Solo lo llama el servidor (webhook de Stripe).
-- No hace nada si ya se aplicó.
create or replace function public.aplicar_pago_online(p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  po   record;
  hoy  date := (now() at time zone 'America/Phoenix')::date;
  g    uuid := gen_random_uuid();
  nota text;
  x    jsonb;
begin
  select * into po from public.pagos_online where id = p_id for update;
  if not found then return 'no existe'; end if;
  if po.estado = 'pagado' then return 'ya aplicado'; end if;
  nota := case po.metodo when 'tarjeta' then 'Pago en línea · tarjeta' else 'Pago en línea · cuenta bancaria' end;
  for x in select * from jsonb_array_elements(coalesce(po.detalle->'renta', '[]'::jsonb)) loop
    insert into public.pagos (inquilino_id, mes, monto, cargo, liquidado, fecha, grupo, nota)
    values (po.inquilino_id, (x->>'mes')::date, (x->>'monto')::numeric, coalesce((x->>'cargo')::numeric, 0),
            coalesce((x->>'liquidado')::boolean, false), hoy, g, nota);
  end loop;
  if to_regclass('public.servicio_pagos') is not null then
    for x in select * from jsonb_array_elements(coalesce(po.detalle->'servicios', '[]'::jsonb)) loop
      insert into public.servicio_pagos (cobro_id, inquilino_id, monto, fecha, grupo, nota)
      values ((x->>'cobro_id')::bigint, po.inquilino_id, (x->>'monto')::numeric, hoy, g, nota);
    end loop;
  end if;
  update public.pagos_online set estado = 'pagado', pagado = now(), grupo = g where id = p_id;
  return 'aplicado';
end $$;
revoke all on function public.aplicar_pago_online(uuid) from public, anon, authenticated;
grant execute on function public.aplicar_pago_online(uuid) to service_role;

-- ---------- "Ya pagué por Zelle o transferencia" ----------
create table if not exists public.avisos_pago (
  id            bigint generated always as identity primary key,
  inquilino_id  uuid not null default public.mi_inquilino_id() references public.inquilinos(id) on delete cascade,
  metodo        text not null check (metodo in ('zelle', 'transferencia', 'otro')),
  monto         numeric(10,2) not null check (monto > 0 and monto < 100000),
  fecha         date not null,
  nota          text not null default '' check (length(nota) <= 200),
  estado        text not null default 'nuevo' check (estado in ('nuevo', 'registrado', 'descartado')),
  creado        timestamptz not null default now()
);
create index if not exists avisos_pago_estado_idx on public.avisos_pago (estado, creado desc);
alter table public.avisos_pago enable row level security;
drop policy if exists apago_ver on public.avisos_pago;
create policy apago_ver on public.avisos_pago for select to authenticated
  using (public.es_admin() or inquilino_id = public.mi_inquilino_id());
drop policy if exists apago_nuevo on public.avisos_pago;
create policy apago_nuevo on public.avisos_pago for insert to authenticated
  with check (inquilino_id = public.mi_inquilino_id() and estado = 'nuevo'
              and fecha <= (now() at time zone 'America/Phoenix')::date and fecha > (now() at time zone 'America/Phoenix')::date - 60);
drop policy if exists apago_admin on public.avisos_pago;
create policy apago_admin on public.avisos_pago for update to authenticated
  using (public.es_admin()) with check (public.es_admin());
drop policy if exists apago_borrar on public.avisos_pago;
create policy apago_borrar on public.avisos_pago for delete to authenticated using (public.es_admin());
grant select, insert, update, delete on public.avisos_pago to authenticated;
revoke all on public.avisos_pago from anon;

-- Máximo 5 avisos al día por inquilino, y correo a Arso Group con cada uno.
create or replace function public.avisar_pago_inquilino() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  clave text; portal text; inq record;
  met text := case new.metodo when 'zelle' then 'Zelle' when 'transferencia' then 'transferencia' else 'otro medio' end;
begin
  if (select count(*) from public.avisos_pago where inquilino_id = new.inquilino_id and creado > now() - interval '1 day') >= 5 then
    raise exception 'Demasiados avisos hoy. Intenta mañana.';
  end if;
  begin
    if to_regclass('public.avisos_config') is null then return new; end if;
    select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
    if clave is null then return new; end if;
    execute 'select portal_url from public.avisos_config where id = 1' into portal;
    select nombre, propiedad into inq from public.inquilinos where id = new.inquilino_id;
    perform net.http_post(
      url     := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
      body    := jsonb_build_object(
        'from', public.avisos_de(), 'to', public.avisos_para(),
        'subject', '💵 ' || inq.nombre || ' dice que pagó $' || to_char(new.monto, 'FM999,999,990.00') || ' por ' || met,
        'text', inq.nombre || ' · ' || coalesce(nullif(inq.propiedad, ''), 'sin propiedad') || E'\n\n'
          || 'Dice que pagó $' || to_char(new.monto, 'FM999,999,990.00') || ' por ' || met || ' el ' || to_char(new.fecha, 'DD/MM/YYYY') || '.'
          || case when new.nota <> '' then E'\nNota: ' || new.nota else '' end
          || E'\n\nRevisa tu banco y, si llegó, regístralo en el portal: ' || coalesce(portal, '') || '#cobro'));
  exception when others then null;   -- si el correo falla, el aviso igual queda en el portal
  end;
  return new;
end $$;
revoke all on function public.avisar_pago_inquilino() from public, anon, authenticated;
drop trigger if exists avisar_pago_inquilino on public.avisos_pago;
create trigger avisar_pago_inquilino before insert on public.avisos_pago
  for each row execute function public.avisar_pago_inquilino();
