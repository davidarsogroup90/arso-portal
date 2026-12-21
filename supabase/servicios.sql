-- =====================================================================
-- Arso Group · Servicios compartidos (agua, luz, gas…)
-- El recibo se divide: el inquilino paga su parte (por ejemplo 50%),
-- se le cobra en el portal, y la parte de Arso Group va a Gastos.
-- Necesita: schema.sql, propiedades.sql, gastos.sql (y avisos.sql para el correo).
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

-- Qué parte paga cada inquilino de cada servicio. Ej.: {"agua": 50, "luz": 50, "gas": 50}
alter table public.inquilinos add column if not exists servicios jsonb not null default '{}'::jsonb
  check (jsonb_typeof(servicios) = 'object');

-- Lo que se le cobra al inquilino de un recibo.
create table if not exists public.servicio_cobros (
  id            bigint generated always as identity primary key,
  inquilino_id  uuid not null references public.inquilinos(id) on delete cascade,
  propiedad_id  bigint references public.propiedades(id) on delete set null,
  servicio      text not null check (servicio in ('agua', 'luz', 'gas', 'basura', 'internet', 'otro')),
  periodo       date not null check (extract(day from periodo) = 1),   -- mes del recibo
  total         numeric(10,2) not null check (total > 0 and total < 1000000),
  porcentaje    numeric(5,2) not null check (porcentaje > 0 and porcentaje <= 100),
  monto         numeric(10,2) not null check (monto > 0 and monto <= total),   -- la parte del inquilino
  vence         date not null,
  recibo        text,              -- foto o PDF del recibo (carpeta "servicios")
  nota          text not null default '' check (length(nota) <= 500),
  grupo         uuid not null,     -- mismo recibo dividido entre varios inquilinos
  gasto_id      bigint references public.gastos(id) on delete set null,
  creado        timestamptz not null default now()
);
create index if not exists servicio_cobros_inq_idx on public.servicio_cobros (inquilino_id, vence);
create index if not exists servicio_cobros_grupo_idx on public.servicio_cobros (grupo);

-- Pagos de servicios. Un pago que cubre varios recibos comparte "grupo".
create table if not exists public.servicio_pagos (
  id            bigint generated always as identity primary key,
  cobro_id      bigint not null references public.servicio_cobros(id) on delete cascade,
  inquilino_id  uuid not null references public.inquilinos(id) on delete cascade,
  monto         numeric(10,2) not null check (monto > 0),
  fecha         date not null default current_date,
  grupo         uuid not null,
  nota          text check (length(nota) <= 120),
  registrado    timestamptz not null default now()
);
create index if not exists servicio_pagos_inq_idx on public.servicio_pagos (inquilino_id, fecha desc);

alter table public.servicio_cobros enable row level security;
alter table public.servicio_pagos enable row level security;
drop policy if exists sco_admin on public.servicio_cobros;
create policy sco_admin on public.servicio_cobros for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
drop policy if exists sco_ver on public.servicio_cobros;
create policy sco_ver on public.servicio_cobros for select to authenticated
  using (inquilino_id = public.mi_inquilino_id());
drop policy if exists spa_admin on public.servicio_pagos;
create policy spa_admin on public.servicio_pagos for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
drop policy if exists spa_ver on public.servicio_pagos;
create policy spa_ver on public.servicio_pagos for select to authenticated
  using (inquilino_id = public.mi_inquilino_id());
grant select, insert, update, delete on public.servicio_cobros, public.servicio_pagos to authenticated;
revoke all on public.servicio_cobros, public.servicio_pagos from anon;

-- ---------- Carpeta privada de recibos de servicios ----------
-- Arso Group sube y borra. Cada inquilino puede abrir solo los recibos que se le cobraron.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('servicios', 'servicios', false, 10485760,
        array['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;

drop policy if exists serv_admin on storage.objects;
create policy serv_admin on storage.objects for all to authenticated
  using (bucket_id = 'servicios' and public.es_admin())
  with check (bucket_id = 'servicios' and public.es_admin());
drop policy if exists serv_ver on storage.objects;
create policy serv_ver on storage.objects for select to authenticated
  using (bucket_id = 'servicios' and exists (
    select 1 from public.servicio_cobros c where c.recibo = name and c.inquilino_id = public.mi_inquilino_id()));

-- ---------- Correo al inquilino con su parte ----------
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
revoke all on function public.avisar_servicio() from public, anon, authenticated;
drop trigger if exists avisar_servicio on public.servicio_cobros;
create trigger avisar_servicio after insert on public.servicio_cobros
  for each row execute function public.avisar_servicio();
