-- =====================================================================
-- Arso Group · Depósitos en garantía
-- Depósitos que dejó cada inquilino (seguridad, mascota, llaves…) y la
-- liquidación cuando se muda: descuentos, cuánto se devuelve y cuándo.
-- Necesita: schema.sql.
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

create table if not exists public.depositos (
  id            bigint generated always as identity primary key,
  inquilino_id  uuid not null references public.inquilinos(id) on delete restrict,
  concepto      text not null default 'Depósito de seguridad' check (length(trim(concepto)) between 1 and 100),
  monto         numeric(10,2) not null check (monto > 0 and monto < 100000),
  recibido      date not null default current_date,
  nota          text not null default '' check (length(nota) <= 500),
  creado        timestamptz not null default now()
);
create index if not exists depositos_inq_idx on public.depositos (inquilino_id);

-- Una liquidación por inquilino. Descuentos: [{"concepto": "...", "monto": 0}]
create table if not exists public.deposito_cierres (
  inquilino_id    uuid primary key references public.inquilinos(id) on delete restrict,
  salida          date not null default current_date,
  descuentos      jsonb not null default '[]'::jsonb check (jsonb_typeof(descuentos) = 'array' and jsonb_array_length(descuentos) <= 40),
  nota            text not null default '' check (length(nota) <= 2000),
  estado          text not null default 'borrador' check (estado in ('borrador', 'cerrado')),
  devuelto_fecha  date,
  metodo          text not null default '' check (length(metodo) <= 100),
  actualizado     timestamptz not null default now()
);

alter table public.depositos enable row level security;
alter table public.deposito_cierres enable row level security;

drop policy if exists dep_admin on public.depositos;
create policy dep_admin on public.depositos for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
drop policy if exists dep_ver on public.depositos;
create policy dep_ver on public.depositos for select to authenticated
  using (inquilino_id = public.mi_inquilino_id());

drop policy if exists cie_admin on public.deposito_cierres;
create policy cie_admin on public.deposito_cierres for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
-- El inquilino solo ve la liquidación cuando ya está terminada.
drop policy if exists cie_ver on public.deposito_cierres;
create policy cie_ver on public.deposito_cierres for select to authenticated
  using (inquilino_id = public.mi_inquilino_id() and estado = 'cerrado');

grant select, insert, update, delete on public.depositos, public.deposito_cierres to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.depositos, public.deposito_cierres from anon;
