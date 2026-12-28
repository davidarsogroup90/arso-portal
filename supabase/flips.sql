-- =====================================================================
-- Arso Group · Flips (comprar, remodelar y vender casas)
-- Solo Arso Group (administradores) puede ver o cambiar estos datos.
-- Los inquilinos nunca los ven.
-- Necesita: schema.sql (usa es_admin()).
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

-- ---------- Cada casa ----------
create table if not exists public.flips (
  id                  bigint generated always as identity primary key,
  direccion           text not null check (length(trim(direccion)) between 1 and 200),
  ciudad              text not null default '' check (length(ciudad) <= 120),
  etapa               text not null default 'prospecto'
                      check (etapa in ('prospecto', 'oferta', 'contrato', 'comprada', 'remodelacion', 'venta', 'vendida', 'descartada')),
  fuente              text not null default '' check (length(fuente) <= 120),     -- de dónde salió el trato
  notas               text not null default '' check (length(notas) <= 5000),
  -- Análisis (lo estimado)
  precio_lista        numeric(12,2) check (precio_lista >= 0),
  oferta              numeric(12,2) check (oferta >= 0),
  arv                 numeric(12,2) check (arv >= 0),                               -- valor después de remodelar
  rehab_estimado      numeric(12,2) check (rehab_estimado >= 0),
  meses_estimados     numeric(5,1) not null default 6 check (meses_estimados between 0 and 60),
  cierre_compra       numeric(12,2) check (cierre_compra >= 0),                     -- costos de cierre al comprar ($)
  comision_venta_pct  numeric(5,2) not null default 6 check (comision_venta_pct between 0 and 20),
  cierre_venta_pct    numeric(5,2) not null default 2 check (cierre_venta_pct between 0 and 20),
  mantener_mensual    numeric(10,2) check (mantener_mensual >= 0),                  -- seguro, servicios, impuestos, HOA por mes
  regla_pct           numeric(5,2) not null default 70 check (regla_pct between 1 and 100),
  -- Préstamo
  prestamista         text not null default '' check (length(prestamista) <= 120),
  prestamo_monto      numeric(12,2) check (prestamo_monto >= 0),
  prestamo_tasa       numeric(6,3) check (prestamo_tasa between 0 and 60),         -- % al año
  prestamo_puntos     numeric(5,2) check (prestamo_puntos between 0 and 20),       -- % al inicio
  -- Lo real
  precio_compra       numeric(12,2) check (precio_compra >= 0),
  fecha_compra        date,
  precio_lista_venta  numeric(12,2) check (precio_lista_venta >= 0),
  precio_venta        numeric(12,2) check (precio_venta >= 0),
  fecha_venta         date,
  creado              timestamptz not null default now(),
  actualizado         timestamptz not null default now(),
  check (fecha_venta is null or fecha_compra is null or fecha_venta >= fecha_compra)
);
create index if not exists flips_etapa_idx on public.flips (etapa, actualizado desc);

-- ---------- Presupuesto de remodelación (por categoría) ----------
create table if not exists public.flip_partidas (
  id         bigint generated always as identity primary key,
  flip_id    bigint not null references public.flips(id) on delete cascade,
  categoria  text not null check (length(trim(categoria)) between 1 and 60),
  estimado   numeric(12,2) not null default 0 check (estimado >= 0),
  notas      text not null default '' check (length(notas) <= 300),
  unique (flip_id, categoria)
);

-- ---------- Gastos reales ----------
-- tipo: compra (cierre al comprar), remodelacion, mantener (seguro, servicios, impuestos, HOA, intereses), venta (comisiones y cierre).
create table if not exists public.flip_gastos (
  id          bigint generated always as identity primary key,
  flip_id     bigint not null references public.flips(id) on delete cascade,
  fecha       date not null,
  tipo        text not null check (tipo in ('compra', 'remodelacion', 'mantener', 'venta')),
  categoria   text not null default '' check (length(categoria) <= 60),
  descripcion text not null default '' check (length(descripcion) <= 300),
  proveedor   text not null default '' check (length(proveedor) <= 120),
  monto       numeric(12,2) not null check (monto > 0 and monto < 10000000),
  recibo      text check (length(recibo) <= 300),
  creado      timestamptz not null default now()
);
create index if not exists flip_gastos_flip_idx on public.flip_gastos (flip_id, fecha desc);

-- ---------- Fotos y documentos ----------
create table if not exists public.flip_archivos (
  id       bigint generated always as identity primary key,
  flip_id  bigint not null references public.flips(id) on delete cascade,
  tipo     text not null check (tipo in ('antes', 'durante', 'despues', 'documento')),
  nombre   text not null default '' check (length(nombre) <= 200),
  archivo  text not null check (length(archivo) <= 300),
  creado   timestamptz not null default now()
);
create index if not exists flip_archivos_flip_idx on public.flip_archivos (flip_id, creado);

-- ---------- Solo administradores ----------
alter table public.flips         enable row level security;
alter table public.flip_partidas enable row level security;
alter table public.flip_gastos   enable row level security;
alter table public.flip_archivos enable row level security;
drop policy if exists flips_admin on public.flips;
create policy flips_admin on public.flips for all to authenticated using (public.es_admin()) with check (public.es_admin());
drop policy if exists flip_partidas_admin on public.flip_partidas;
create policy flip_partidas_admin on public.flip_partidas for all to authenticated using (public.es_admin()) with check (public.es_admin());
drop policy if exists flip_gastos_admin on public.flip_gastos;
create policy flip_gastos_admin on public.flip_gastos for all to authenticated using (public.es_admin()) with check (public.es_admin());
drop policy if exists flip_archivos_admin on public.flip_archivos;
create policy flip_archivos_admin on public.flip_archivos for all to authenticated using (public.es_admin()) with check (public.es_admin());
grant select, insert, update, delete on public.flips, public.flip_partidas, public.flip_gastos, public.flip_archivos to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.flips, public.flip_partidas, public.flip_gastos, public.flip_archivos from anon;

-- Fecha de "actualizado" al cambiar algo.
create or replace function public.flip_actualizado() returns trigger
language plpgsql set search_path = public as $$
begin new.actualizado := now(); return new; end $$;
revoke all on function public.flip_actualizado() from public, anon, authenticated;
drop trigger if exists flip_actualizado on public.flips;
create trigger flip_actualizado before update on public.flips
  for each row execute function public.flip_actualizado();

-- ---------- Carpeta privada para fotos, recibos y documentos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('flips', 'flips', false, 26214400,
        array['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;
drop policy if exists flips_archivos_admin on storage.objects;
create policy flips_archivos_admin on storage.objects for all to authenticated
  using (bucket_id = 'flips' and public.es_admin())
  with check (bucket_id = 'flips' and public.es_admin());
