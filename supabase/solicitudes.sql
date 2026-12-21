-- =====================================================================
-- Arso Group · Solicitudes de renta en línea
-- Unidades disponibles (públicas) y solicitudes que cualquiera puede mandar
-- desde arsotenant.com/#solicitud, con ID y comprobantes de ingreso.
-- Solo Arso Group ve las solicitudes y sus documentos. No se pide SSN.
-- Necesita: schema.sql, avisos.sql y propiedades.sql.
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

-- ---------- Unidades disponibles ----------
create table if not exists public.vacantes (
  id            bigint generated always as identity primary key,
  propiedad_id  bigint references public.propiedades(id) on delete set null,
  unidad        text not null default '' check (length(unidad) <= 20),
  titulo        text not null check (length(trim(titulo)) between 1 and 200),
  renta         numeric(10,2) check (renta >= 0),
  detalles      text not null default '' check (length(detalles) <= 200),   -- ej.: 2 recámaras · 1 baño
  disponible    date,
  descripcion   text not null default '' check (length(descripcion) <= 2000),
  activa        boolean not null default true,
  creado        timestamptz not null default now()
);
-- Fotos de la unidad (la primera es la portada).
alter table public.vacantes add column if not exists fotos text[] not null default '{}' check (cardinality(fotos) <= 20);
-- Datos para la página pública: recámaras, baños, tamaño, mascotas y zona para el mapa.
alter table public.vacantes add column if not exists recamaras numeric(3,1) check (recamaras >= 0 and recamaras <= 20);
alter table public.vacantes add column if not exists banos     numeric(3,1) check (banos >= 0 and banos <= 20);
alter table public.vacantes add column if not exists pies2     integer check (pies2 > 0 and pies2 < 100000);
alter table public.vacantes add column if not exists mascotas  text not null default '' check (mascotas in ('', 'si', 'no', 'preguntar'));
alter table public.vacantes add column if not exists zona      text not null default '' check (length(zona) <= 200);
alter table public.vacantes enable row level security;
drop policy if exists vac_ver on public.vacantes;
create policy vac_ver on public.vacantes for select to anon, authenticated
  using (activa or public.es_admin());
drop policy if exists vac_admin on public.vacantes;
create policy vac_admin on public.vacantes for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
grant select on public.vacantes to anon, authenticated;
grant insert, update, delete on public.vacantes to authenticated;
revoke insert, update, delete on public.vacantes from anon;

-- Carpeta pública de fotos de las unidades (cualquiera puede verlas; solo Arso Group sube y borra).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vacantes', 'vacantes', true, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true;
drop policy if exists vac_fotos_admin on storage.objects;
create policy vac_fotos_admin on storage.objects for all to authenticated
  using (bucket_id = 'vacantes' and public.es_admin())
  with check (bucket_id = 'vacantes' and public.es_admin());

-- ---------- Solicitudes ----------
create table if not exists public.solicitudes (
  id                 uuid primary key,          -- lo genera la página, para ligar los documentos
  vacante_id         bigint references public.vacantes(id) on delete set null,
  unidad_texto       text not null default '' check (length(unidad_texto) <= 200),
  nombre             text not null check (length(trim(nombre)) between 2 and 120),
  email              text not null check (length(email) <= 200 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  telefono           text not null check (length(telefono) between 7 and 30),
  mudanza            date,
  ocupantes          int check (ocupantes between 1 and 20),
  mascotas           text not null default '' check (length(mascotas) <= 300),
  empleador          text not null default '' check (length(empleador) <= 200),
  puesto             text not null default '' check (length(puesto) <= 120),
  tiempo_empleo      text not null default '' check (length(tiempo_empleo) <= 60),
  ingreso_mensual    numeric(10,2) check (ingreso_mensual >= 0 and ingreso_mensual < 10000000),
  domicilio_actual   text not null default '' check (length(domicilio_actual) <= 300),
  arrendador_actual  text not null default '' check (length(arrendador_actual) <= 200),
  tel_arrendador     text not null default '' check (length(tel_arrendador) <= 30),
  tiempo_domicilio   text not null default '' check (length(tiempo_domicilio) <= 60),
  motivo_mudanza     text not null default '' check (length(motivo_mudanza) <= 500),
  referencias        text not null default '' check (length(referencias) <= 1000),
  comentarios        text not null default '' check (length(comentarios) <= 2000),
  documentos         text[] not null default '{}' check (cardinality(documentos) <= 10),
  idioma             text not null default 'es' check (idioma in ('es', 'en')),
  acepto             boolean not null check (acepto),
  estado             text not null default 'nueva' check (estado in ('nueva', 'revisando', 'aprobada', 'rechazada')),
  notas              text not null default '' check (length(notas) <= 4000),   -- notas internas de Arso Group
  creado             timestamptz not null default now()
);
create index if not exists solicitudes_creado_idx on public.solicitudes (creado desc);
-- Historial de desalojos: lo que contesta el solicitante y lo que revisa Arso Group.
alter table public.solicitudes add column if not exists desalojo_previo boolean;
alter table public.solicitudes add column if not exists desalojo_explicacion text not null default '' check (length(desalojo_explicacion) <= 1000);
alter table public.solicitudes add column if not exists revision_desalojo text not null default '' check (revision_desalojo in ('', 'limpio', 'encontrado'));
alter table public.solicitudes add column if not exists revision_nota text not null default '' check (length(revision_nota) <= 2000);
alter table public.solicitudes add column if not exists revision_fecha date;

alter table public.solicitudes enable row level security;
-- Cualquiera puede mandar una solicitud nueva (sin poder leer ninguna).
drop policy if exists sol_mandar on public.solicitudes;
create policy sol_mandar on public.solicitudes for insert to anon, authenticated
  with check (
    estado = 'nueva' and notas = ''
    and revision_desalojo = '' and revision_nota = '' and revision_fecha is null
    and creado between now() - interval '5 minutes' and now() + interval '5 minutes'
    and not exists (select 1 from unnest(documentos) d where d not like id::text || '/%' or d like '%..%')
  );
drop policy if exists sol_admin on public.solicitudes;
create policy sol_admin on public.solicitudes for all to authenticated
  using (public.es_admin()) with check (public.es_admin());
grant insert on public.solicitudes to anon, authenticated;
grant select, update, delete on public.solicitudes to authenticated;
revoke select, update, delete on public.solicitudes from anon;

-- ---------- Documentos de las solicitudes (carpeta privada) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('solicitudes', 'solicitudes', false, 10485760,
        array['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;

-- ¿Ya existe una solicitud con ese número? (para no dejar agregar archivos después de mandarla)
create or replace function public.solicitud_existe(p_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.solicitudes where id::text = p_id)
$$;
revoke all on function public.solicitud_existe(text) from public;
grant execute on function public.solicitud_existe(text) to anon, authenticated;

-- El solicitante solo puede subir archivos (no verlos ni borrarlos), en una carpeta con el número de su solicitud.
drop policy if exists sol_docs_subir on storage.objects;
create policy sol_docs_subir on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'solicitudes'
    and (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and not public.solicitud_existe((storage.foldername(name))[1])
  );
drop policy if exists sol_docs_admin on storage.objects;
create policy sol_docs_admin on storage.objects for all to authenticated
  using (bucket_id = 'solicitudes' and public.es_admin())
  with check (bucket_id = 'solicitudes' and public.es_admin());

-- ---------- Avisos por correo ----------
-- A Arso Group: cada solicitud nueva. Al solicitante: confirmación (si hay remitente con tu dominio).
-- Límites para evitar abusos: máximo 2 confirmaciones por correo al día y 30 avisos por hora.
create or replace function public.avisar_solicitud() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  clave  text;
  cfg    record;
  rem    text;
  enlace text;
begin
  begin
    select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  exception when others then clave := null;
  end;
  if clave is null or to_regclass('public.avisos_config') is null then return new; end if;
  if (select count(*) from public.solicitudes where creado > now() - interval '1 hour') > 30 then return new; end if;
  execute 'select correo, portal_url from public.avisos_config where id = 1' into cfg;
  begin
    execute 'select remitente from public.avisos_config where id = 1' into rem;
  exception when undefined_column then rem := null;
  end;
  enlace := coalesce(cfg.portal_url, '') || '#solicitud-ver/' || new.id;

  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'from',    public.avisos_de(),
      'to',      public.avisos_para(),
      'subject', 'Nueva solicitud de renta · ' || new.nombre,
      'text',    new.nombre || ' mandó una solicitud'
                 || case when new.unidad_texto <> '' then ' para ' || new.unidad_texto else '' end || E'.\n\n'
                 || 'Teléfono: ' || new.telefono || E'\nCorreo: ' || new.email
                 || coalesce(E'\nIngreso mensual: $' || to_char(new.ingreso_mensual, 'FM999,999,990.00'), '')
                 || E'\nDocumentos: ' || cardinality(new.documentos)
                 || case when new.desalojo_previo then E'\n⚠️ Dice que SÍ ha tenido un desalojo: ' || new.desalojo_explicacion
                         when new.desalojo_previo is false then E'\nDesalojos previos: dice que no' else '' end
                 || E'\n\nVer la solicitud: ' || enlace));

  if coalesce(trim(rem), '') <> ''
     and (select count(*) from public.solicitudes where lower(email) = lower(new.email) and creado > now() - interval '1 day') <= 2 then
    perform net.http_post(
      url     := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
      body    := jsonb_build_object(
        'from', rem, 'to', jsonb_build_array(new.email),
        'subject', 'Recibimos tu solicitud · We received your application',
        'text', 'Hola ' || new.nombre || E',\n\nRecibimos tu solicitud de renta'
                || case when new.unidad_texto <> '' then ' para ' || new.unidad_texto else '' end
                || E'. La vamos a revisar y te contactaremos pronto.\n\n'
                || 'We received your rental application'
                || case when new.unidad_texto <> '' then ' for ' || new.unidad_texto else '' end
                || E'. We will review it and contact you soon.\n\nArso Group',
        'html', public.correo_html(
          'Recibimos tu solicitud',
          'Hola ' || split_part(new.nombre, ' ', 1) || E',\n\n' || 'Gracias por mandar tu solicitud de renta'
            || case when new.unidad_texto <> '' then ' para ' || new.unidad_texto else '' end
            || '. La vamos a revisar y te contactaremos pronto. No tienes que hacer nada más por ahora.',
          'We received your application',
          'Hi ' || split_part(new.nombre, ' ', 1) || E',\n\n' || 'Thank you for your rental application'
            || case when new.unidad_texto <> '' then ' for ' || new.unidad_texto else '' end
            || '. We will review it and contact you soon. There is nothing else you need to do for now.',
          'Ver más casas · See more homes', regexp_replace(coalesce(cfg.portal_url, ''), '[#?].*$', '') || case when right(regexp_replace(coalesce(cfg.portal_url, ''), '[#?].*$', ''), 1) = '/' then '' else '/' end || 'rentas/',
          null, null, null, false)));
  end if;
  return new;
exception when others then
  return new;   -- un correo que falla nunca debe impedir que llegue la solicitud
end $$;
revoke all on function public.avisar_solicitud() from public, anon, authenticated;

drop trigger if exists avisar_solicitud on public.solicitudes;
create trigger avisar_solicitud after insert on public.solicitudes
  for each row execute function public.avisar_solicitud();
