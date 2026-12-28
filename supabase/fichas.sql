-- =====================================================================
-- Arso Group · Ficha de cada propiedad y vencimientos con alertas
-- Hipoteca, seguro, impuesto de la propiedad, HOA, garantías y cualquier
-- fecha que no se te debe pasar. Arso Group recibe un correo antes de cada
-- vencimiento. Solo administradores; los inquilinos nunca lo ven.
-- NO guardes aquí contraseñas ni números de cuenta completos.
-- Necesita: schema.sql, propiedades.sql y avisos.sql.
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

-- ---------- Ficha (una por propiedad) ----------
create table if not exists public.propiedad_fichas (
  propiedad_id      bigint primary key references public.propiedades(id) on delete cascade,
  -- La casa
  direccion         text not null default '' check (length(direccion) <= 300),
  parcela           text not null default '' check (length(parcela) <= 60),       -- APN / parcel number
  compra_fecha      date,
  compra_precio     numeric(12,2) check (compra_precio >= 0),
  valor_estimado    numeric(12,2) check (valor_estimado >= 0),
  -- Hipoteca
  banco             text not null default '' check (length(banco) <= 120),
  pago_mensual      numeric(10,2) check (pago_mensual >= 0),
  tasa              numeric(6,3) check (tasa between 0 and 40),
  saldo             numeric(12,2) check (saldo >= 0),
  saldo_fecha       date,
  termina           date,
  escrow            boolean not null default false,   -- el banco paga seguro e impuestos
  -- Seguro
  aseguradora       text not null default '' check (length(aseguradora) <= 120),
  poliza            text not null default '' check (length(poliza) <= 60),
  prima_anual       numeric(10,2) check (prima_anual >= 0),
  agente            text not null default '' check (length(agente) <= 200),       -- nombre y teléfono
  -- Impuesto de la propiedad
  impuesto_anual    numeric(10,2) check (impuesto_anual >= 0),
  -- HOA
  hoa_nombre        text not null default '' check (length(hoa_nombre) <= 120),
  hoa_cuota         numeric(10,2) check (hoa_cuota >= 0),
  hoa_cada          text not null default 'mensual' check (hoa_cada in ('mensual', 'trimestral', 'semestral', 'anual')),
  hoa_contacto      text not null default '' check (length(hoa_contacto) <= 200),
  notas             text not null default '' check (length(notas) <= 5000),
  actualizado       timestamptz not null default now()
);

-- ---------- Vencimientos ----------
-- clave: 'seguro', 'impuesto1', 'impuesto2' para los que se manejan desde la ficha; null para los demás.
create table if not exists public.vencimientos (
  id            bigint generated always as identity primary key,
  propiedad_id  bigint not null references public.propiedades(id) on delete cascade,
  clave         text check (clave in ('seguro', 'impuesto1', 'impuesto2')),
  tipo          text not null default 'otro'
                check (tipo in ('seguro', 'impuesto', 'hoa', 'hipoteca', 'garantia', 'licencia', 'inspeccion', 'servicio', 'otro')),
  titulo        text not null check (length(trim(titulo)) between 1 and 150),
  fecha         date not null,
  cada_meses    int not null default 0 check (cada_meses between 0 and 120),   -- 0 = no se repite
  avisar_dias   int not null default 30 check (avisar_dias between 0 and 120),
  monto         numeric(12,2) check (monto >= 0),
  nota          text not null default '' check (length(nota) <= 1000),
  activo        boolean not null default true,
  hecho         date,                                                    -- la última vez que se marcó listo
  creado        timestamptz not null default now(),
  unique (propiedad_id, clave)
);
create index if not exists vencimientos_fecha_idx on public.vencimientos (fecha) where activo;

-- ---------- Solo administradores ----------
alter table public.propiedad_fichas enable row level security;
alter table public.vencimientos enable row level security;
drop policy if exists fichas_admin on public.propiedad_fichas;
create policy fichas_admin on public.propiedad_fichas for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
drop policy if exists venc_admin on public.vencimientos;
create policy venc_admin on public.vencimientos for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
grant select, insert, update, delete on public.propiedad_fichas, public.vencimientos to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.propiedad_fichas, public.vencimientos from anon;

create or replace function public.ficha_actualizada() returns trigger
language plpgsql set search_path = public as $$
begin new.actualizado := now(); return new; end $$;
revoke all on function public.ficha_actualizada() from public, anon, authenticated;
drop trigger if exists ficha_actualizada on public.propiedad_fichas;
create trigger ficha_actualizada before update on public.propiedad_fichas
  for each row execute function public.ficha_actualizada();

-- ---------- Correo a Arso Group ----------
-- Avisa cuando falta lo que dice "avisar_dias", 7 días antes y el mismo día.
-- Los lunes también manda los que ya se vencieron y no se han marcado listos.
create or replace function public.avisar_vencimientos() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  clave text; portal text; hoy date := (now() at time zone 'America/Phoenix')::date;
  lista text; n int;
begin
  if to_regclass('public.avisos_config') is null then return; end if;
  select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  if clave is null then return; end if;
  execute 'select portal_url from public.avisos_config where id = 1' into portal;

  select count(*),
         string_agg(format('• %s · %s · %s%s', v.titulo, p.nombre,
           case when v.fecha < hoy then 'VENCIÓ el ' || to_char(v.fecha, 'DD/MM/YYYY')
                when v.fecha = hoy then 'VENCE HOY'
                else 'vence el ' || to_char(v.fecha, 'DD/MM/YYYY') || ' (en ' || (v.fecha - hoy) || ' días)' end,
           case when v.monto is not null then ' · $' || to_char(v.monto, 'FM999,999,990.00') else '' end), E'\n' order by v.fecha, p.nombre)
    into n, lista
    from public.vencimientos v join public.propiedades p on p.id = v.propiedad_id
   where v.activo and (
         v.fecha - v.avisar_dias = hoy or v.fecha - 7 = hoy or v.fecha = hoy
      or (v.fecha < hoy and extract(isodow from hoy) = 1));
  if coalesce(n, 0) = 0 then return; end if;

  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'from', public.avisos_de(), 'to', public.avisos_para(),
      'subject', '📅 ' || case when n = 1 then 'Tienes 1 vencimiento' else 'Tienes ' || n || ' vencimientos' end,
      'text', E'Estas fechas de tus propiedades vencen pronto:\n\n' || lista
              || E'\n\nMárcalas como listas en: ' || coalesce(portal, '') || '#propiedades',
      'html', public.correo_html('Vencimientos de tus propiedades',
              E'Estas fechas de tus propiedades vencen pronto:\n\n' || lista
              || E'\n\nCuando ya lo pagues o lo renueves, márcalo como listo en el portal.',
              null, null, 'Ver propiedades', coalesce(portal, '') || '#propiedades', null, null, null, false)));
end $$;
revoke all on function public.avisar_vencimientos() from public, anon, authenticated;

create extension if not exists pg_cron;
-- Todos los días a las 7:20 am de Arizona (14:20 UTC).
select cron.schedule('avisar-vencimientos', '20 14 * * *', 'select public.avisar_vencimientos()');
