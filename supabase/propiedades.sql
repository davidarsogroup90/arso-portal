-- =====================================================================
-- Arso Group · Propiedades
-- Lista de propiedades que Arso Group puede cambiar desde el portal.
-- Cada inquilino se liga a una propiedad (y su unidad, si tiene).
-- Si cambias el nombre de una propiedad, se cambia solo en sus inquilinos.
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

create table if not exists public.propiedades (
  id        bigint generated always as identity primary key,
  nombre    text not null check (length(trim(nombre)) between 1 and 200),
  unidades  text not null default '' check (length(unidades) <= 200),
  creado    timestamptz not null default now()
);

alter table public.propiedades enable row level security;
drop policy if exists prop_admin on public.propiedades;
create policy prop_admin on public.propiedades for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

grant select, insert, update, delete on public.propiedades to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.propiedades from anon;

-- ---------- Liga de cada inquilino con su propiedad ----------
alter table public.inquilinos add column if not exists propiedad_id bigint references public.propiedades(id) on delete set null;
alter table public.inquilinos add column if not exists unidad text not null default '';
create index if not exists inquilinos_prop_idx on public.inquilinos (propiedad_id);

-- El texto "propiedad" del inquilino se arma solo: nombre de la propiedad + unidad.
create or replace function public.armar_propiedad() returns trigger
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  if new.propiedad_id is not null then
    select nombre into n from public.propiedades where id = new.propiedad_id;
    new.propiedad := coalesce(n, '') ||
      case when trim(coalesce(new.unidad, '')) <> '' then ' · Unidad ' || trim(new.unidad) else '' end;
  end if;
  return new;
end $$;

drop trigger if exists armar_propiedad on public.inquilinos;
create trigger armar_propiedad before insert or update on public.inquilinos
  for each row execute function public.armar_propiedad();

-- Al cambiar el nombre de una propiedad, se actualizan sus inquilinos.
create or replace function public.renombrar_propiedad() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.nombre is distinct from old.nombre then
    update public.inquilinos set propiedad_id = propiedad_id where propiedad_id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists renombrar_propiedad on public.propiedades;
create trigger renombrar_propiedad after update on public.propiedades
  for each row execute function public.renombrar_propiedad();

revoke all on function public.armar_propiedad(), public.renombrar_propiedad() from public, anon, authenticated;

-- ---------- Tus propiedades ----------
-- Las direcciones no van en este archivo porque el código es público.
-- Agrégalas desde la pestaña Propiedades del panel.

-- Liga a los inquilinos que ya tenían escrita exactamente esa dirección.
update public.inquilinos i set propiedad_id = p.id
from public.propiedades p
where i.propiedad_id is null and lower(trim(i.propiedad)) = lower(p.nombre);
