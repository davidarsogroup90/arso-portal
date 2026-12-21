-- =====================================================================
-- Arso Group · Avisos a inquilinos, mantenimiento preventivo y
-- costo de los reportes de mantenimiento (se anota solo en Gastos).
-- Necesita: schema.sql, propiedades.sql, gastos.sql y avisos.sql.
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

-- Propiedad del inquilino que inició sesión.
create or replace function public.mi_propiedad_id() returns bigint
language sql stable security definer set search_path = public as $$
  select propiedad_id from public.inquilinos where email = public.mi_email() and activo
$$;
revoke all on function public.mi_propiedad_id() from public, anon;
grant execute on function public.mi_propiedad_id() to authenticated;

-- =====================================================================
-- 1. Avisos a todos los inquilinos (o a los de una propiedad)
-- =====================================================================
create table if not exists public.anuncios (
  id            bigint generated always as identity primary key,
  propiedad_id  bigint references public.propiedades(id) on delete cascade,   -- vacío = todos
  titulo        text not null check (length(trim(titulo)) between 1 and 150),
  texto         text not null check (length(trim(texto)) between 1 and 4000),
  titulo_en     text not null default '' check (length(titulo_en) <= 150),
  texto_en      text not null default '' check (length(texto_en) <= 4000),
  por_correo    boolean not null default true,
  enviados      int not null default 0,
  creado        timestamptz not null default now()
);
create index if not exists anuncios_creado_idx on public.anuncios (creado desc);

create table if not exists public.anuncio_lecturas (
  anuncio_id    bigint not null references public.anuncios(id) on delete cascade,
  inquilino_id  uuid not null references public.inquilinos(id) on delete cascade,
  leido         timestamptz not null default now(),
  primary key (anuncio_id, inquilino_id)
);

alter table public.anuncios enable row level security;
alter table public.anuncio_lecturas enable row level security;

drop policy if exists anu_admin on public.anuncios;
create policy anu_admin on public.anuncios for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
-- El inquilino ve los avisos para todos y los de su propiedad.
drop policy if exists anu_ver on public.anuncios;
create policy anu_ver on public.anuncios for select to authenticated
  using (public.mi_inquilino_id() is not null and (propiedad_id is null or propiedad_id = public.mi_propiedad_id()));

drop policy if exists lec_admin on public.anuncio_lecturas;
create policy lec_admin on public.anuncio_lecturas for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
drop policy if exists lec_ver on public.anuncio_lecturas;
create policy lec_ver on public.anuncio_lecturas for select to authenticated
  using (inquilino_id = public.mi_inquilino_id());
drop policy if exists lec_marcar on public.anuncio_lecturas;
create policy lec_marcar on public.anuncio_lecturas for insert to authenticated
  with check (inquilino_id = public.mi_inquilino_id()
    and exists (select 1 from public.anuncios a where a.id = anuncio_id
                 and (a.propiedad_id is null or a.propiedad_id = public.mi_propiedad_id())));

grant select, insert, update, delete on public.anuncios, public.anuncio_lecturas to authenticated;
revoke all on public.anuncios, public.anuncio_lecturas from anon;

-- Correo a cada inquilino del aviso (un solo envío en lote a Resend).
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
revoke all on function public.mandar_anuncio() from public, anon, authenticated;
drop trigger if exists mandar_anuncio on public.anuncios;
create trigger mandar_anuncio after insert on public.anuncios
  for each row execute function public.mandar_anuncio();

-- =====================================================================
-- 2. Mantenimiento preventivo (tareas que se repiten)
-- =====================================================================
create table if not exists public.tareas (
  id            bigint generated always as identity primary key,
  propiedad_id  bigint references public.propiedades(id) on delete cascade,
  titulo        text not null check (length(trim(titulo)) between 1 and 150),
  cada_meses    int not null check (cada_meses between 1 and 120),
  proxima       date not null,
  categoria     text not null default 'reparaciones',
  nota          text not null default '' check (length(nota) <= 1000),
  activa        boolean not null default true,
  creado        timestamptz not null default now()
);
create index if not exists tareas_proxima_idx on public.tareas (proxima) where activa;

create table if not exists public.tareas_hechas (
  id         bigint generated always as identity primary key,
  tarea_id   bigint not null references public.tareas(id) on delete cascade,
  fecha      date not null default current_date,
  quien      text not null default '' check (length(quien) <= 150),
  costo      numeric(12,2) check (costo >= 0 and costo < 10000000),
  nota       text not null default '' check (length(nota) <= 1000),
  gasto_id   bigint references public.gastos(id) on delete set null,
  creado     timestamptz not null default now()
);
create index if not exists tareas_hechas_idx on public.tareas_hechas (tarea_id, fecha desc);

alter table public.tareas enable row level security;
alter table public.tareas_hechas enable row level security;
drop policy if exists tar_admin on public.tareas;
create policy tar_admin on public.tareas for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
drop policy if exists tah_admin on public.tareas_hechas;
create policy tah_admin on public.tareas_hechas for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
grant select, insert, update, delete on public.tareas, public.tareas_hechas to authenticated;
revoke all on public.tareas, public.tareas_hechas from anon;

-- Correo a Arso Group: tareas que tocan en 7 días o hoy (y los lunes, las atrasadas).
create or replace function public.avisar_tareas() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  clave text; portal text;
  lista text;
begin
  if to_regclass('public.avisos_config') is null then return; end if;
  select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  execute 'select portal_url from public.avisos_config where id = 1' into portal;
  if clave is null then return; end if;
  if not exists (select 1 from public.tareas where activa and
                 (proxima in (current_date, current_date + 7) or (proxima < current_date and extract(isodow from current_date) = 1))) then
    return;
  end if;

  select string_agg(format('• %s · %s · %s', t.titulo, coalesce(p.nombre, 'Todas'),
           case when t.proxima < current_date then 'ATRASADA desde el ' || to_char(t.proxima, 'DD/MM/YYYY')
                when t.proxima = current_date then 'HOY'
                else 'el ' || to_char(t.proxima, 'DD/MM/YYYY') end), E'\n' order by t.proxima, p.nombre)
    into lista
    from public.tareas t left join public.propiedades p on p.id = t.propiedad_id
   where t.activa and t.proxima <= current_date + 7;

  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'from', public.avisos_de(), 'to', public.avisos_para(),
      'subject', '🔧 Mantenimiento por hacer',
      'text', E'Estas tareas de mantenimiento tocan pronto:\n\n' || lista
              || E'\n\nMárcalas como hechas en: ' || coalesce(portal, '') || '#mantenimiento'));
end $$;
revoke all on function public.avisar_tareas() from public, anon, authenticated;

create extension if not exists pg_cron;
-- Todos los días a las 7:10 am de Arizona (14:10 UTC).
select cron.schedule('avisar-tareas', '10 14 * * *', 'select public.avisar_tareas()');

-- =====================================================================
-- 3. Costo de los reportes de mantenimiento (se guarda también en Gastos)
-- =====================================================================
alter table public.reportes add column if not exists costo numeric(12,2) check (costo >= 0 and costo < 10000000);
alter table public.reportes add column if not exists proveedor text not null default '' check (length(proveedor) <= 150);
alter table public.reportes add column if not exists gasto_id bigint references public.gastos(id) on delete set null;
alter table public.reportes add column if not exists terminado timestamptz;
