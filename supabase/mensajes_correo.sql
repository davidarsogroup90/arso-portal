-- =====================================================================
-- Arso Group · Correo al inquilino cuando la oficina le escribe
-- Manda un correo por cada mensaje que ustedes escriben en el portal.
-- No repite los recordatorios de renta ni los contratos: esos ya
-- mandan su propio correo.
-- Necesita: schema.sql, avisos.sql y contratos_varios.sql.
-- Cómo usarlo: Supabase › SQL Editor › pegar todo › Run.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================
create or replace function public.avisar_inquilino()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  clave  text;
  cfg    public.avisos_config%rowtype;
  inq    record;
begin
  -- Los recordatorios automáticos no los escribe una persona con sesión.
  if auth.uid() is null then return new; end if;
  if new.texto like 'Te mandamos tu contrato "%' then return new; end if;

  select decrypted_secret into clave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  select * into cfg from public.avisos_config where id = 1;
  select nombre, email into inq from public.inquilinos where id = new.inquilino_id;
  if clave is null or coalesce(trim(inq.email), '') = '' then return new; end if;

  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || clave, 'Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'from',    public.avisos_de(),
      'to',      jsonb_build_array(inq.email),
      'subject', 'Nuevo mensaje de Arso Group / New message',
      'text',    'Hola ' || coalesce(inq.nombre, '') || E',\n\n' || coalesce(new.texto, '')
                 || E'\n\nResponde en el portal / Reply in the portal: ' || coalesce(cfg.portal_url, '')
    )
  );
  return new;
exception when others then
  -- Un aviso que falla nunca debe impedir que se guarde el mensaje.
  return new;
end $function$;
revoke all on function public.avisar_inquilino() from public, anon, authenticated;

create or replace trigger avisar_inquilino
after insert on public.mensajes
for each row when (new.de_admin)
execute function public.avisar_inquilino();
