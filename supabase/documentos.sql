-- =====================================================================
-- Arso Group · Contratos y documentos
-- Fechas de contrato, documentos por inquilino y aviso por correo
-- 60, 30 y 7 días antes de que venza un contrato.
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

-- ---------- Fechas del contrato ----------
alter table public.inquilinos add column if not exists contrato_inicio date;
alter table public.inquilinos add column if not exists contrato_fin date;

-- ---------- Documentos ----------
create table if not exists public.documentos (
  id            bigint generated always as identity primary key,
  inquilino_id  uuid not null references public.inquilinos(id) on delete cascade,
  nombre        text not null check (length(nombre) between 1 and 200),
  es_contrato   boolean not null default false,
  archivo       text not null,
  creado        timestamptz not null default now()
);
create index if not exists documentos_inq_idx on public.documentos (inquilino_id, creado desc);

alter table public.documentos enable row level security;

drop policy if exists doc_ver on public.documentos;
create policy doc_ver on public.documentos for select to authenticated
  using (public.es_admin() or inquilino_id = public.mi_inquilino_id());
drop policy if exists doc_admin on public.documentos;
create policy doc_admin on public.documentos for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

grant select, insert, update, delete on public.documentos to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.documentos from anon;

-- ---------- Carpeta privada de archivos ----------
-- Solo Arso Group sube y borra. Cada inquilino ve solo su subcarpeta.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 20971520,
        array['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;

drop policy if exists docs_admin on storage.objects;
create policy docs_admin on storage.objects for all to authenticated
  using (bucket_id = 'documentos' and public.es_admin())
  with check (bucket_id = 'documentos' and public.es_admin());

drop policy if exists docs_ver on storage.objects;
create policy docs_ver on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = public.mi_inquilino_id()::text);

-- ---------- Aviso diario de contratos por vencer ----------
-- Usa la misma clave de Resend y el mismo correo de avisos.sql.
-- Si los avisos por correo no están configurados, no hace nada.
create or replace function public.avisar_contratos() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  clave  text;
  cfg    record;
  lista  text;
begin
  if to_regclass('public.avisos_config') is null then return; end if;
  select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  execute 'select correo, portal_url from public.avisos_config where id = 1' into cfg;
  if clave is null or cfg.correo is null then return; end if;

  select string_agg(
           format('• %s · %s · vence el %s (en %s días)', nombre, coalesce(nullif(propiedad, ''), 'sin propiedad'),
                  to_char(contrato_fin, 'DD/MM/YYYY'), contrato_fin - current_date)
           || E'\n  ' || cfg.portal_url || '#inquilino/' || id,
           E'\n' order by contrato_fin)
    into lista
    from public.inquilinos
   where activo and contrato_fin - current_date in (60, 30, 7);

  if lista is null then return; end if;

  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'from',    'Portal Arso Group <onboarding@resend.dev>',
      'to',      jsonb_build_array(cfg.correo),
      'subject', 'Contratos por vencer',
      'text',    E'Estos contratos están por vencer:\n\n' || lista
                 || E'\n\nPuedes ofrecer la renovación desde la conversación de cada inquilino.'
    )
  );
end $$;

revoke all on function public.avisar_contratos() from public, anon, authenticated;

-- Todos los días a las 8 am de Arizona (15:00 UTC).
create extension if not exists pg_cron;
select cron.schedule('avisar-contratos', '0 15 * * *', 'select public.avisar_contratos()');
