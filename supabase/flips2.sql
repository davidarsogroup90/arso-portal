-- =====================================================================
-- Arso Group · Flips, parte 2
-- Estimador de materiales con tu lista de precios, contratistas y pagos
-- por avance (draws), comparables (comps), pendientes por etapa, socios,
-- pasar una casa a rentas y alertas por correo.
-- Solo administradores. Necesita: flips.sql, propiedades.sql, fichas.sql, avisos.sql.
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada (no cambia los precios que ya editaste).
-- =====================================================================

-- ---------- Datos de la casa (para el estimador y los comps) ----------
alter table public.flips add column if not exists ft2           int check (ft2 between 100 and 30000);
alter table public.flips add column if not exists recamaras     int check (recamaras between 0 and 20);
alter table public.flips add column if not exists banos         numeric(3,1) check (banos between 0 and 20);
alter table public.flips add column if not exists pisos         int not null default 1 check (pisos between 1 and 4);
alter table public.flips add column if not exists anio          int check (anio between 1850 and 2100);
alter table public.flips add column if not exists estimado      jsonb not null default '{}'::jsonb;
alter table public.flips add column if not exists prestamo_vence date;
alter table public.flips add column if not exists propiedad_id  bigint references public.propiedades(id) on delete set null;

-- Nueva etapa: "rentada" (te la quedaste para rentar).
alter table public.flips drop constraint if exists flips_etapa_check;
alter table public.flips add constraint flips_etapa_check
  check (etapa in ('prospecto', 'oferta', 'contrato', 'comprada', 'remodelacion', 'venta', 'vendida', 'rentada', 'descartada'));

-- ---------- Tu lista de precios ----------
create table if not exists public.flip_precios (
  clave      text primary key check (clave ~ '^[a-z0-9_]{1,40}$'),
  categoria  text not null check (length(categoria) between 1 and 40),
  nombre     text not null check (length(trim(nombre)) between 1 and 120),
  unidad     text not null check (length(unidad) between 1 and 30),
  precio     numeric(12,2) not null default 0 check (precio >= 0),
  nota       text not null default '' check (length(nota) <= 300),
  orden      int not null default 100,
  ejemplo    boolean not null default true,       -- true = precio de ejemplo que todavía no cambias
  actualizado timestamptz not null default now()
);

-- Precios de ejemplo (instalado, material + mano de obra). CÁMBIALOS por los tuyos en Flips › Precios.
insert into public.flip_precios (clave, categoria, nombre, unidad, precio, nota, orden) values
  ('ac_ton',          'ac',        'Aire acondicionado completo (unidad + instalación)', 'tonelada', 2400, 'Sistema nuevo, por tonelada', 10),
  ('ductos',          'ac',        'Ductos nuevos',                                     'pie² de casa', 4, 'Solo si están en mal estado', 11),
  ('techo_shingle',   'techo',     'Techo de shingle',                                   'square (100 pie²)', 550, 'Quitar y poner nuevo', 20),
  ('techo_teja',      'techo',     'Techo de teja (underlayment y reacomodo)',           'square (100 pie²)', 900, '', 21),
  ('techo_plano',     'techo',     'Techo plano (foam / roll)',                          'square (100 pie²)', 450, '', 22),
  ('gabinetes_pl',    'cocina',    'Gabinetes de cocina (abajo y arriba)',               'pie lineal', 280, '', 30),
  ('cubierta_ft2',    'cocina',    'Cubierta de cuarzo o granito',                       'pie²', 60, '', 31),
  ('backsplash_ft2',  'cocina',    'Backsplash',                                         'pie²', 22, '', 32),
  ('electro_paq',     'cocina',    'Electrodomésticos (estufa, micro, lavaplatos, refri)', 'paquete', 3200, '', 33),
  ('fregadero',       'cocina',    'Fregadero y llave',                                  'pieza', 450, '', 34),
  ('vanity',          'banos',     'Vanity con cubierta y llave',                        'pieza', 650, '', 40),
  ('taza',            'banos',     'Taza (toilet)',                                      'pieza', 350, '', 41),
  ('tina_regadera',   'banos',     'Tina o base de regadera con llaves',                 'pieza', 1100, '', 42),
  ('azulejo_ft2',     'banos',     'Azulejo instalado (paredes de regadera y piso)',     'pie²', 18, '', 43),
  ('piso_ft2',        'pisos',     'Piso LVP instalado',                                 'pie²', 4.5, '', 50),
  ('pintura_int',     'pintura',   'Pintura interior',                                   'pie² de casa', 2.75, 'Paredes, techos y puertas', 60),
  ('pintura_ext',     'pintura',   'Pintura exterior',                                   'pie² de casa', 2.25, '', 61),
  ('ventana',         'ventanas',  'Ventana dual pane instalada',                        'ventana', 650, '', 70),
  ('puerta_int',      'puertas',   'Puerta interior con chapa',                          'puerta', 250, '', 80),
  ('puerta_ext',      'puertas',   'Puerta de entrada',                                  'puerta', 1200, '', 81),
  ('outlet',          'electrico', 'Contactos y apagadores (cambiar)',                   'pieza', 25, 'Incluye GFCI en cocina y baños', 90),
  ('lampara',         'electrico', 'Lámparas y ventiladores de techo',                   'pieza', 150, '', 91),
  ('panel',           'electrico', 'Panel eléctrico nuevo',                              'panel', 2800, '', 92),
  ('calentador',      'plomeria',  'Calentador de agua',                                 'pieza', 1800, '', 100),
  ('repipe',          'plomeria',  'Tubería nueva (re-pipe)',                            'pie² de casa', 4, 'Solo casas viejas con galvanizado', 101),
  ('jardin',          'exterior',  'Jardín y exterior',                                  'casa', 2000, 'Limpieza, grava, plantas', 110),
  ('dumpster',        'limpieza',  'Contenedor de basura (dumpster)',                    'contenedor', 550, '', 120),
  ('limpieza_final',  'limpieza',  'Limpieza final',                                     'casa', 450, '', 121),
  ('permisos',        'permisos',  'Permisos',                                           'global', 1500, '', 130)
on conflict (clave) do nothing;

-- ---------- Contratistas (sirven para todas las casas) ----------
create table if not exists public.contratistas (
  id            bigint generated always as identity primary key,
  nombre        text not null check (length(trim(nombre)) between 1 and 120),
  empresa       text not null default '' check (length(empresa) <= 120),
  oficio        text not null default '' check (length(oficio) <= 80),
  telefono      text not null default '' check (length(telefono) <= 40),
  email         text not null default '' check (length(email) <= 200),
  licencia      text not null default '' check (length(licencia) <= 40),     -- ROC de Arizona
  seguro_vence  date,
  w9            boolean not null default false,
  w9_archivo    text check (length(w9_archivo) <= 300),
  notas         text not null default '' check (length(notas) <= 2000),
  activo        boolean not null default true,
  creado        timestamptz not null default now()
);

-- ---------- Trabajos (lo que se contrató en cada casa) y pagos por avance ----------
create table if not exists public.flip_trabajos (
  id             bigint generated always as identity primary key,
  flip_id        bigint not null references public.flips(id) on delete cascade,
  contratista_id bigint references public.contratistas(id) on delete set null,
  categoria      text not null default 'Otro' check (length(categoria) between 1 and 60),
  descripcion    text not null default '' check (length(descripcion) <= 500),
  monto          numeric(12,2) not null default 0 check (monto >= 0),     -- lo que se acordó
  inicio         date,
  termina        date,
  estado         text not null default 'pendiente' check (estado in ('pendiente', 'en_proceso', 'terminado')),
  avance         int not null default 0 check (avance between 0 and 100),
  creado         timestamptz not null default now()
);
create index if not exists flip_trabajos_flip_idx on public.flip_trabajos (flip_id);

create table if not exists public.flip_draws (
  id          bigint generated always as identity primary key,
  trabajo_id  bigint not null references public.flip_trabajos(id) on delete cascade,
  flip_id     bigint not null references public.flips(id) on delete cascade,
  fecha       date not null,
  monto       numeric(12,2) not null check (monto > 0 and monto < 10000000),
  concepto    text not null default '' check (length(concepto) <= 300),
  metodo      text not null default '' check (length(metodo) <= 40),
  lien_waiver text check (length(lien_waiver) <= 300),           -- foto o PDF del lien waiver firmado
  gasto_id    bigint references public.flip_gastos(id) on delete set null,
  creado      timestamptz not null default now()
);
create index if not exists flip_draws_trabajo_idx on public.flip_draws (trabajo_id);

-- Cada pago a un contratista se anota solo como gasto de remodelación de la casa.
create or replace function public.draw_a_gasto() returns trigger
language plpgsql security definer set search_path = public as $$
declare t record; nom text; gid bigint;
begin
  if tg_op = 'DELETE' then
    if old.gasto_id is not null then delete from public.flip_gastos where id = old.gasto_id; end if;
    return old;
  end if;
  select tr.categoria, tr.flip_id, c.nombre, c.empresa into t
    from public.flip_trabajos tr left join public.contratistas c on c.id = tr.contratista_id where tr.id = new.trabajo_id;
  if t.flip_id is distinct from new.flip_id then raise exception 'El pago no es de esta casa.'; end if;
  nom := coalesce(nullif(t.empresa, ''), t.nombre, '');
  if tg_op = 'INSERT' or new.gasto_id is null then
    insert into public.flip_gastos (flip_id, fecha, tipo, categoria, descripcion, proveedor, monto, recibo)
    values (new.flip_id, new.fecha, 'remodelacion', left(t.categoria, 60), left('Pago a contratista' || case when new.concepto <> '' then ': ' || new.concepto else '' end, 300),
            left(nom, 120), new.monto, new.lien_waiver)
    returning id into gid;
    new.gasto_id := gid;
  else
    update public.flip_gastos set fecha = new.fecha, monto = new.monto, recibo = new.lien_waiver,
      descripcion = left('Pago a contratista' || case when new.concepto <> '' then ': ' || new.concepto else '' end, 300)
    where id = new.gasto_id;
  end if;
  return new;
end $$;
revoke all on function public.draw_a_gasto() from public, anon, authenticated;
drop trigger if exists draw_a_gasto on public.flip_draws;
create trigger draw_a_gasto before insert or update on public.flip_draws
  for each row execute function public.draw_a_gasto();
drop trigger if exists draw_borrar_gasto on public.flip_draws;
create trigger draw_borrar_gasto after delete on public.flip_draws
  for each row execute function public.draw_a_gasto();

-- ---------- Comparables ----------
create table if not exists public.flip_comps (
  id         bigint generated always as identity primary key,
  flip_id    bigint not null references public.flips(id) on delete cascade,
  direccion  text not null check (length(trim(direccion)) between 1 and 200),
  precio     numeric(12,2) not null check (precio > 0),
  ft2        int not null check (ft2 between 100 and 30000),
  recamaras  int check (recamaras between 0 and 20),
  banos      numeric(3,1) check (banos between 0 and 20),
  vendida    date,
  distancia  numeric(5,2) check (distancia >= 0),       -- millas
  remodelada boolean not null default true,
  nota       text not null default '' check (length(nota) <= 300),
  usar       boolean not null default true,
  creado     timestamptz not null default now()
);
create index if not exists flip_comps_flip_idx on public.flip_comps (flip_id);

-- ---------- Pendientes por etapa ----------
create table if not exists public.flip_pendientes (
  id       bigint generated always as identity primary key,
  flip_id  bigint not null references public.flips(id) on delete cascade,
  fase     text not null default 'otro' check (fase in ('compra', 'obra', 'venta', 'otro')),
  texto    text not null check (length(trim(texto)) between 1 and 200),
  hecho    date,
  orden    int not null default 100,
  creado   timestamptz not null default now()
);
create index if not exists flip_pendientes_flip_idx on public.flip_pendientes (flip_id, orden);

-- ---------- Socios o inversionistas ----------
create table if not exists public.flip_socios (
  id          bigint generated always as identity primary key,
  flip_id     bigint not null references public.flips(id) on delete cascade,
  nombre      text not null check (length(trim(nombre)) between 1 and 120),
  aporte      numeric(12,2) not null default 0 check (aporte >= 0),       -- dinero que puso
  porcentaje  numeric(5,2) not null default 0 check (porcentaje between 0 and 100),   -- de la ganancia
  nota        text not null default '' check (length(nota) <= 300),
  creado      timestamptz not null default now()
);
create index if not exists flip_socios_flip_idx on public.flip_socios (flip_id);

-- ---------- Solo administradores ----------
do $$
declare t text;
begin
  foreach t in array array['flip_precios', 'contratistas', 'flip_trabajos', 'flip_draws', 'flip_comps', 'flip_pendientes', 'flip_socios'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.es_admin()) with check (public.es_admin())', t || '_admin', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to authenticated;

create or replace function public.precio_actualizado() returns trigger
language plpgsql set search_path = public as $$
begin new.actualizado := now(); if new.precio is distinct from old.precio then new.ejemplo := false; end if; return new; end $$;
revoke all on function public.precio_actualizado() from public, anon, authenticated;
drop trigger if exists precio_actualizado on public.flip_precios;
create trigger precio_actualizado before update on public.flip_precios
  for each row execute function public.precio_actualizado();

-- ---------- Pasar una casa a rentas ----------
-- Crea la propiedad en el portal de rentas con su ficha (dirección, compra, valor) y marca el flip como "rentada".
create or replace function public.flip_a_renta(p_flip bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare f record; pid bigint; rehab numeric;
begin
  if not public.es_admin() then raise exception 'Solo Arso Group.'; end if;
  select * into f from public.flips where id = p_flip for update;
  if f.id is null then raise exception 'No se encontró la casa.'; end if;
  if f.propiedad_id is not null then return f.propiedad_id; end if;
  select coalesce(sum(monto), 0) into rehab from public.flip_gastos where flip_id = p_flip and tipo in ('compra', 'remodelacion');
  insert into public.propiedades (nombre) values (left(f.direccion, 200)) returning id into pid;
  insert into public.propiedad_fichas (propiedad_id, direccion, compra_fecha, compra_precio, valor_estimado, banco, notas)
  values (pid, left(trim(f.direccion || case when f.ciudad <> '' then ', ' || f.ciudad else '' end), 300), f.fecha_compra, f.precio_compra, f.arv,
          left(f.prestamista, 120),
          'Venía de Flips. Costo de compra $' || to_char(coalesce(f.precio_compra, 0), 'FM999,999,990') ||
          ' + cierre y remodelación $' || to_char(rehab, 'FM999,999,990') ||
          '. Dale estos números a tu contador para la depreciación.')
  on conflict (propiedad_id) do nothing;
  update public.flips set propiedad_id = pid, etapa = 'rentada' where id = p_flip;
  return pid;
end $$;
revoke all on function public.flip_a_renta(bigint) from public, anon;
grant execute on function public.flip_a_renta(bigint) to authenticated;

-- ---------- Alertas por correo a Arso Group ----------
-- Préstamo que vence (30 días, 7 días y el día), seguro de contratistas que vence (30 días y el día),
-- y los lunes: trabajos atrasados y préstamos vencidos.
create or replace function public.avisar_flips() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  clave text; portal text; hoy date := (now() at time zone 'America/Phoenix')::date;
  lunes boolean := extract(isodow from (now() at time zone 'America/Phoenix')::date) = 1;
  l1 text; l2 text; l3 text; cuerpo text;
begin
  if to_regclass('public.avisos_config') is null then return; end if;
  select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  if clave is null then return; end if;
  execute 'select portal_url from public.avisos_config where id = 1' into portal;

  select string_agg(format('• Préstamo de %s%s · %s', direccion, case when prestamista <> '' then ' (' || prestamista || ')' else '' end,
           case when prestamo_vence < hoy then 'VENCIÓ el ' || to_char(prestamo_vence, 'DD/MM/YYYY')
                when prestamo_vence = hoy then 'VENCE HOY' else 'vence el ' || to_char(prestamo_vence, 'DD/MM/YYYY') || ' (en ' || (prestamo_vence - hoy) || ' días)' end), E'\n' order by prestamo_vence)
    into l1 from public.flips
   where prestamo_vence is not null and etapa in ('contrato', 'comprada', 'remodelacion', 'venta')
     and (prestamo_vence - hoy in (30, 7, 0) or (prestamo_vence < hoy and lunes));

  select string_agg(format('• Seguro de %s%s · %s', nombre, case when empresa <> '' then ' (' || empresa || ')' else '' end,
           case when seguro_vence < hoy then 'VENCIÓ el ' || to_char(seguro_vence, 'DD/MM/YYYY') when seguro_vence = hoy then 'VENCE HOY'
                else 'vence el ' || to_char(seguro_vence, 'DD/MM/YYYY') end), E'\n' order by seguro_vence)
    into l2 from public.contratistas
   where activo and seguro_vence is not null and (seguro_vence - hoy in (30, 0) or (seguro_vence < hoy and lunes and seguro_vence > hoy - 60));

  if lunes then
    select string_agg(format('• %s · %s%s · debía terminar el %s', f.direccion, t.categoria,
             case when c.nombre is not null then ' (' || c.nombre || ')' else '' end, to_char(t.termina, 'DD/MM/YYYY')), E'\n' order by t.termina)
      into l3 from public.flip_trabajos t join public.flips f on f.id = t.flip_id left join public.contratistas c on c.id = t.contratista_id
     where t.estado <> 'terminado' and t.termina < hoy and f.etapa in ('comprada', 'remodelacion', 'venta');
  end if;

  if l1 is null and l2 is null and l3 is null then return; end if;
  cuerpo := concat_ws(E'\n\n',
    case when l1 is not null then E'Préstamos:\n' || l1 end,
    case when l2 is not null then E'Seguro de contratistas:\n' || l2 end,
    case when l3 is not null then E'Trabajos atrasados:\n' || l3 end);
  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'from', public.avisos_de(), 'to', public.avisos_para(),
      'subject', '🏚️ Flips: tienes pendientes',
      'text', cuerpo || E'\n\nVer en: ' || coalesce(portal, '') || 'flips/',
      'html', public.correo_html('Pendientes de tus flips', cuerpo, null, null, 'Abrir Flips', coalesce(portal, '') || 'flips/', null, null, null, false)));
end $$;
revoke all on function public.avisar_flips() from public, anon, authenticated;

create extension if not exists pg_cron;
-- Todos los días a las 7:25 am de Arizona (14:25 UTC).
select cron.schedule('avisar-flips', '25 14 * * *', 'select public.avisar_flips()');
