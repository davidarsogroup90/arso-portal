-- =====================================================================
-- Arso Group · Portal de inquilinos
-- Base de datos y reglas de acceso para Supabase.
-- Cómo usarlo: Supabase › SQL Editor › New query › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

-- ---------- Tablas ----------

-- Correos de las personas de Arso Group que administran el portal.
create table if not exists public.admins (
  email text primary key check (email = lower(email))
);

-- Inquilinos registrados. Solo estos correos pueden entrar al portal.
create table if not exists public.inquilinos (
  id         uuid primary key default gen_random_uuid(),
  email      text not null unique check (email = lower(email)),
  nombre     text not null,
  propiedad  text not null default '',
  renta      numeric(10,2) not null default 0,
  dia_pago   int  not null default 1 check (dia_pago between 1 and 31),
  link_pago  text,
  activo     boolean not null default true,
  creado     timestamptz not null default now()
);

-- Pagos de renta que Arso Group marca como recibidos (uno por mes).
create table if not exists public.pagos (
  id            uuid primary key default gen_random_uuid(),
  inquilino_id  uuid not null references public.inquilinos(id) on delete cascade,
  mes           date not null check (extract(day from mes) = 1),
  monto         numeric(10,2) not null,
  registrado    timestamptz not null default now(),
  unique (inquilino_id, mes)
);

-- Reportes de mantenimiento.
create table if not exists public.reportes (
  id            bigint generated always as identity primary key,
  inquilino_id  uuid not null references public.inquilinos(id) on delete cascade,
  descripcion   text not null check (length(descripcion) between 1 and 4000),
  urgente       boolean not null default false,
  foto          text,
  estado        text not null default 'nuevo' check (estado in ('nuevo','en_proceso','terminado')),
  creado        timestamptz not null default now()
);

-- Mensajes entre cada inquilino y Arso Group.
create table if not exists public.mensajes (
  id            bigint generated always as identity primary key,
  inquilino_id  uuid not null references public.inquilinos(id) on delete cascade,
  de_admin      boolean not null default false,
  texto         text not null check (length(texto) between 1 and 4000),
  leido         boolean not null default false,
  creado        timestamptz not null default now()
);

create index if not exists reportes_inq_idx on public.reportes (inquilino_id, creado desc);
create index if not exists mensajes_inq_idx on public.mensajes (inquilino_id, creado);
create index if not exists pagos_inq_idx    on public.pagos (inquilino_id, mes desc);

-- ---------- Quién es quién ----------

-- Correo de quien inició sesión (ya verificado por el enlace que le llegó).
create or replace function public.mi_email() returns text
language sql stable set search_path = public as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''))
$$;

create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where email = public.mi_email())
$$;

create or replace function public.mi_inquilino_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.inquilinos where email = public.mi_email() and activo
$$;

-- ---------- Reglas de acceso (Row Level Security) ----------

alter table public.admins     enable row level security;
alter table public.inquilinos enable row level security;
alter table public.pagos      enable row level security;
alter table public.reportes   enable row level security;
alter table public.mensajes   enable row level security;

drop policy if exists admins_ver on public.admins;
create policy admins_ver on public.admins for select to authenticated
  using (public.es_admin());

drop policy if exists inq_ver on public.inquilinos;
create policy inq_ver on public.inquilinos for select to authenticated
  using (public.es_admin() or id = public.mi_inquilino_id());
drop policy if exists inq_admin on public.inquilinos;
create policy inq_admin on public.inquilinos for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

drop policy if exists pagos_ver on public.pagos;
create policy pagos_ver on public.pagos for select to authenticated
  using (public.es_admin() or inquilino_id = public.mi_inquilino_id());
drop policy if exists pagos_admin on public.pagos;
create policy pagos_admin on public.pagos for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

drop policy if exists rep_ver on public.reportes;
create policy rep_ver on public.reportes for select to authenticated
  using (public.es_admin() or inquilino_id = public.mi_inquilino_id());
drop policy if exists rep_crear on public.reportes;
create policy rep_crear on public.reportes for insert to authenticated
  with check (
    public.es_admin()
    or (inquilino_id = public.mi_inquilino_id() and estado = 'nuevo'
        and (foto is null or foto like public.mi_inquilino_id()::text || '/%'))
  );
drop policy if exists rep_admin_cambiar on public.reportes;
create policy rep_admin_cambiar on public.reportes for update to authenticated
  using (public.es_admin()) with check (public.es_admin());
drop policy if exists rep_admin_borrar on public.reportes;
create policy rep_admin_borrar on public.reportes for delete to authenticated
  using (public.es_admin());

drop policy if exists msg_ver on public.mensajes;
create policy msg_ver on public.mensajes for select to authenticated
  using (public.es_admin() or inquilino_id = public.mi_inquilino_id());
drop policy if exists msg_crear on public.mensajes;
create policy msg_crear on public.mensajes for insert to authenticated
  with check (
    (public.es_admin() and de_admin)
    or (inquilino_id = public.mi_inquilino_id() and not de_admin and not leido)
  );
drop policy if exists msg_admin_cambiar on public.mensajes;
create policy msg_admin_cambiar on public.mensajes for update to authenticated
  using (public.es_admin()) with check (public.es_admin());

-- Permisos de tabla para quien inició sesión (las reglas de arriba deciden qué filas ve).
-- Los proyectos nuevos de Supabase no los dan solos.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.admins, public.inquilinos, public.pagos, public.reportes, public.mensajes to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.mi_email(), public.es_admin(), public.mi_inquilino_id() to authenticated;

-- Los visitantes sin sesión no tocan nada.
revoke all on public.admins, public.inquilinos, public.pagos, public.reportes, public.mensajes from anon;

-- ---------- Fotos de los reportes ----------
-- Carpeta privada "fotos". Cada inquilino sube a su propia subcarpeta.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;

drop policy if exists fotos_subir on storage.objects;
create policy fotos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = public.mi_inquilino_id()::text);

drop policy if exists fotos_ver on storage.objects;
create policy fotos_ver on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and (public.es_admin()
         or (storage.foldername(name))[1] = public.mi_inquilino_id()::text));
