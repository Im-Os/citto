-- MYRAC APPOINTMENTS — Testigos del tablero, audio del ruido y notificaciones del navegador (1-dic-2026).
--
-- * citas.testigos: claves de los testigos que el cliente ve encendidos (p. ej. 'motor', 'motor:parpadea').
-- * citas.audio_path: ruta del audio en el bucket privado "audios" (carpeta = id del taller).
--   Lo sube el servidor (/api/citas/detalles) con la llave secreta; el equipo del taller lo escucha
--   con un enlace firmado. Nadie fuera del taller puede leerlo.
-- * avisos_push: suscripciones del navegador de cada usuario del taller para notificarle citas nuevas.

alter table citas add column if not exists testigos text[];
alter table citas add column if not exists audio_path text;
-- Cuándo se notificó al taller de esta cita nueva (evita avisos repetidos).
alter table citas add column if not exists aviso_taller_en timestamptz;
alter table citas drop constraint if exists citas_testigos_ok;
alter table citas add constraint citas_testigos_ok check (
  testigos is null or (cardinality(testigos) <= 30 and array_to_string(testigos, ',') ~ '^[a-z_]+(:parpadea)?(,[a-z_]+(:parpadea)?)*$')
);

-- Bucket privado para audios (4 MB máx.).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audios', 'audios', false, 4194304,
        array['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/x-m4a', 'audio/aac'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function es_miembro_carpeta(p_carpeta text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_carpeta ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and es_miembro(p_carpeta::uuid);
$$;
revoke execute on function es_miembro_carpeta(text) from public, anon;
grant execute on function es_miembro_carpeta(text) to authenticated;

-- El equipo del taller puede leer (y por tanto firmar enlaces de) los audios de su taller. Solo lectura.
drop policy if exists audios_equipo_lee on storage.objects;
create policy audios_equipo_lee on storage.objects for select to authenticated
  using (bucket_id = 'audios' and es_miembro_carpeta((storage.foldername(name))[1]));

-- Suscripciones de notificaciones del navegador.
create table if not exists avisos_push (
  id            uuid primary key default gen_random_uuid(),
  auth_user_id  uuid not null references auth.users(id) on delete cascade,
  taller_id     uuid not null references talleres(id) on delete cascade,
  endpoint      text not null unique,
  p256dh        text not null,
  auth          text not null,
  dispositivo   text,
  creado_en     timestamptz not null default now()
);
create index if not exists avisos_push_taller on avisos_push (taller_id);
alter table avisos_push enable row level security;

drop policy if exists avisos_push_propios on avisos_push;
create policy avisos_push_propios on avisos_push for all to authenticated
  using (auth_user_id = auth.uid())
  with check (auth_user_id = auth.uid() and es_miembro(taller_id));
revoke all on avisos_push from anon;
