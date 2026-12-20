-- =====================================================================
-- Arso Group · Gastos por propiedad
-- Gastos con categoría, monto, nota y recibo (foto o PDF).
-- Solo Arso Group los ve. Los inquilinos nunca.
-- Necesita: schema.sql y propiedades.sql.
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

create table if not exists public.gastos (
  id            bigint generated always as identity primary key,
  propiedad_id  bigint references public.propiedades(id) on delete set null,
  fecha         date not null default current_date,
  categoria     text not null default 'otro' check (categoria in (
                  'reparaciones', 'servicios', 'impuestos', 'seguro', 'hipoteca', 'hoa', 'jardineria',
                  'limpieza', 'plagas', 'administracion', 'legal', 'publicidad', 'electrodomesticos', 'otro')),
  monto         numeric(12,2) not null check (monto > 0 and monto < 10000000),
  descripcion   text not null default '' check (length(descripcion) <= 500),
  recibo        text,
  creado        timestamptz not null default now()
);
create index if not exists gastos_fecha_idx on public.gastos (fecha desc);
create index if not exists gastos_prop_idx on public.gastos (propiedad_id, fecha);

alter table public.gastos enable row level security;
drop policy if exists gas_admin on public.gastos;
create policy gas_admin on public.gastos for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

grant select, insert, update, delete on public.gastos to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.gastos from anon;

-- ---------- Carpeta privada para recibos (solo Arso Group) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recibos', 'recibos', false, 20971520,
        array['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;

drop policy if exists recibos_admin on storage.objects;
create policy recibos_admin on storage.objects for all to authenticated
  using (bucket_id = 'recibos' and public.es_admin())
  with check (bucket_id = 'recibos' and public.es_admin());
