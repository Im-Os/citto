-- CITTO DENTAL — Módulo del giro dental (2-dic-2026)
--
-- Se aplica en la base de datos PROPIA de Citto Dental, DESPUÉS de todas las migraciones del núcleo
-- (supabase/migrations). Ver supabase/giros/README.md.
--
-- Nombres internos del núcleo que se conservan (la app traduce lo que ve la gente):
--   talleres      = consultorios
--   clientes      = pacientes
--   bahias_total  = sillones dentales
--
-- Concepto (Fase 1 dental): la cita reserva un PROFESIONAL y un SILLÓN durante la duración del servicio.
-- Un horario se ofrece si:
--   1) está dentro del horario, el servicio cabe completo antes del cierre y no choca con un bloqueo general;
--   2) hay al menos un profesional activo que atiende el servicio, sin cita encimada ni bloqueo personal;
--   3) los sillones ocupados al mismo tiempo son menos que bahias_total.

-- Profesionales -----------------------------------------------------------------------------
-- El título se elige a mano al dar de alta a cada profesional (nunca se deduce del nombre).
create type titulo_profesional as enum ('Dr.', 'Dra.');

create table profesionales (
  id            uuid primary key default gen_random_uuid(),
  taller_id     uuid not null references talleres(id) on delete cascade,
  titulo        titulo_profesional not null,
  nombre        text not null check (length(trim(nombre)) between 2 and 80),
  especialidad  text check (especialidad is null or length(especialidad) <= 80),
  color         text not null default '#1D5C68' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  activo        boolean not null default true,
  orden         int not null default 0,
  creado_en     timestamptz not null default now()
);
create index on profesionales (taller_id, activo);

-- Qué servicios atiende cada profesional. Un servicio sin nadie asignado lo atiende cualquiera.
create table profesional_servicios (
  profesional_id  uuid not null references profesionales(id) on delete cascade,
  servicio_id     uuid not null references servicios(id) on delete cascade,
  primary key (profesional_id, servicio_id)
);
create index on profesional_servicios (servicio_id);

-- Campos del giro en tablas del núcleo -------------------------------------------------------
alter table servicios add column if not exists duracion_min int not null default 30 check (duracion_min between 10 and 480);
alter table servicios alter column tipo set default 'espera';
alter table bloqueos  add column if not exists profesional_id uuid references profesionales(id) on delete cascade;
alter table citas     alter column vehiculo_id drop not null;
alter table citas     add column if not exists profesional_id uuid references profesionales(id) on delete set null;
alter table citas     add column if not exists duracion_min int not null default 30 check (duracion_min between 10 and 480);
alter table citas     add column if not exists primera_vez boolean not null default false;
alter table clientes  add column if not exists consentimiento_salud timestamptz;
alter table talleres  alter column bahias_total set default 2;
create index on citas (profesional_id, inicio);

-- Seguridad de las tablas nuevas --------------------------------------------------------------
alter table profesionales         enable row level security;
alter table profesional_servicios enable row level security;

create policy profesionales_lectura on profesionales for select using (activo or es_miembro(taller_id));
create policy profesionales_dueno on profesionales for all
  using (es_dueno(taller_id)) with check (es_dueno(taller_id));

create policy prof_servicios_lectura on profesional_servicios for select using (true);
create policy prof_servicios_dueno on profesional_servicios for all
  using (exists (select 1 from profesionales p where p.id = profesional_id and es_dueno(p.taller_id)))
  with check (exists (select 1 from profesionales p join servicios s on s.taller_id = p.taller_id
                      where p.id = profesional_id and s.id = servicio_id and es_dueno(p.taller_id)));

-- Un profesional solo puede quedar en citas y bloqueos de su propio consultorio.
create or replace function validar_profesional_del_taller() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.profesional_id is not null and not exists (
    select 1 from profesionales where id = new.profesional_id and taller_id = new.taller_id
  ) then
    raise exception 'PROFESIONAL_INVALIDO';
  end if;
  return new;
end;
$$;
revoke execute on function validar_profesional_del_taller() from public, anon, authenticated;
create trigger citas_profesional_valido before insert or update of profesional_id on citas
  for each row execute function validar_profesional_del_taller();
create trigger bloqueos_profesional_valido before insert or update of profesional_id on bloqueos
  for each row execute function validar_profesional_del_taller();

-- Ayudantes de disponibilidad -------------------------------------------------------------------
create or replace function profesional_atiende(p_profesional uuid, p_servicio uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from profesional_servicios where servicio_id = p_servicio)
      or exists (select 1 from profesional_servicios where servicio_id = p_servicio and profesional_id = p_profesional);
$$;

-- Sin cita encimada ni bloqueo personal en [p_ini, p_fin).
create or replace function profesional_libre(p_profesional uuid, p_ini timestamptz, p_fin timestamptz, p_excluir uuid default null)
returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (
           select 1 from citas c
           where c.profesional_id = p_profesional
             and c.estado in ('pendiente', 'confirmada', 'recibida')
             and c.id is distinct from p_excluir
             and c.inicio < p_fin
             and c.inicio + make_interval(mins => c.duracion_min) > p_ini)
     and not exists (
           select 1 from bloqueos b
           where b.profesional_id = p_profesional and b.inicio < p_fin and b.fin > p_ini);
$$;

-- Máximo de sillones ocupados al mismo tiempo dentro de [p_ini, p_fin).
create or replace function sillones_ocupados(p_taller uuid, p_ini timestamptz, p_fin timestamptz, p_excluir uuid default null)
returns int
language sql stable security definer set search_path = public as $$
  with cs as (
    select c.inicio, c.inicio + make_interval(mins => c.duracion_min) as fin
    from citas c
    where c.taller_id = p_taller
      and c.estado in ('pendiente', 'confirmada', 'recibida')
      and c.id is distinct from p_excluir
      and c.inicio < p_fin
      and c.inicio + make_interval(mins => c.duracion_min) > p_ini
  ),
  puntos as (select p_ini as p union select inicio from cs where inicio > p_ini)
  select coalesce(max((select count(*) from cs where cs.inicio <= puntos.p and cs.fin > puntos.p)), 0)::int
  from puntos;
$$;

-- Profesional para una cita: el preferido si está libre; si no hay preferencia, el que tenga menos citas ese día.
create or replace function elegir_profesional(
  p_taller uuid, p_servicio uuid, p_ini timestamptz, p_fin timestamptz, p_preferido uuid default null, p_excluir uuid default null
) returns uuid
language sql stable security definer set search_path = public as $$
  select p.id
  from profesionales p
  join talleres t on t.id = p.taller_id
  where p.taller_id = p_taller and p.activo
    and (p_preferido is null or p.id = p_preferido)
    and profesional_atiende(p.id, p_servicio)
    and profesional_libre(p.id, p_ini, p_fin, p_excluir)
  order by (select count(*) from citas c
            where c.profesional_id = p.id and c.estado in ('pendiente', 'confirmada', 'recibida')
              and (c.inicio at time zone t.zona_horaria)::date = (p_ini at time zone t.zona_horaria)::date),
           p.orden, p.nombre
  limit 1;
$$;

-- Horarios disponibles (reemplaza la versión del núcleo) -------------------------------------
drop function if exists horarios_disponibles(text, uuid, date, date);
create function horarios_disponibles(
  p_slug text, p_servicio_id uuid, p_desde date, p_hasta date, p_profesional_id uuid default null
) returns table (inicio timestamptz, cupos_libres int)
language plpgsql stable security definer set search_path = public as $$
declare
  t talleres;
  s servicios;
  v_desde date;
  v_hasta date;
begin
  select * into t from talleres where slug = p_slug;
  if not found then return; end if;

  select * into s from servicios where id = p_servicio_id and taller_id = t.id and activo;
  if not found then return; end if;

  if not exists (select 1 from suscripciones su where su.taller_id = t.id
                 and su.estado in ('prueba', 'activa')
                 and (su.vence_en is null or su.vence_en > now())) then
    return;
  end if;

  v_desde := greatest(p_desde, hoy_taller(t));
  v_hasta := least(p_hasta, hoy_taller(t) + t.dias_anticipacion_max);

  return query
  with dias as (
    select d::date as fecha from generate_series(v_desde, v_hasta, interval '1 day') d
  ),
  bloques as (
    -- Solo inicios en los que el servicio completo cabe antes del cierre.
    select ((dias.fecha + h.abre + make_interval(mins => n * t.intervalo_min)) at time zone t.zona_horaria) as b_inicio
    from dias
    join horario_taller h on h.taller_id = t.id and h.dia_semana = extract(isodow from dias.fecha)
    cross join lateral generate_series(
      0, floor((extract(epoch from (h.cierra - h.abre)) / 60 - s.duracion_min) / t.intervalo_min)::int
    ) as n
  ),
  candidatos as (
    select b.b_inicio, b.b_inicio + make_interval(mins => s.duracion_min) as b_fin
    from bloques b
    where b.b_inicio > now()
      and not exists (
        select 1 from bloqueos bl
        where bl.taller_id = t.id and bl.profesional_id is null
          and bl.inicio < b.b_inicio + make_interval(mins => s.duracion_min)
          and bl.fin > b.b_inicio)
  ),
  con_libres as (
    select c.b_inicio,
           (select count(*) from profesionales p
             where p.taller_id = t.id and p.activo
               and (p_profesional_id is null or p.id = p_profesional_id)
               and profesional_atiende(p.id, s.id)
               and profesional_libre(p.id, c.b_inicio, c.b_fin))::int as libres,
           c.b_fin
    from candidatos c
  )
  select cl.b_inicio, cl.libres
  from con_libres cl
  where cl.libres > 0
    and sillones_ocupados(t.id, cl.b_inicio, cl.b_fin) < t.bahias_total
  order by cl.b_inicio;
end;
$$;

-- Profesionales visibles en la página pública ------------------------------------------------
create or replace function profesionales_publicos(p_slug text)
returns table (id uuid, titulo titulo_profesional, nombre text, especialidad text, color text, servicios uuid[])
language sql stable security definer set search_path = public as $$
  select p.id, p.titulo, p.nombre, p.especialidad, p.color,
         coalesce(array_agg(ps.servicio_id) filter (where ps.servicio_id is not null), '{}')
  from profesionales p
  join talleres t on t.id = p.taller_id
  left join profesional_servicios ps on ps.profesional_id = p.id
  where t.slug = lower(p_slug) and p.activo
  group by p.id
  order by p.orden, p.nombre;
$$;

-- Reserva pública dental ------------------------------------------------------------------------
create or replace function crear_cita_dental(
  p_slug text, p_servicio_id uuid, p_profesional_id uuid, p_inicio timestamptz,
  p_nombre text, p_telefono text, p_email text,
  p_primera_vez boolean, p_notas text, p_consentimiento boolean
) returns table (cita_id uuid, token uuid, estado estado_cita)
language plpgsql volatile security definer set search_path = public as $$
declare
  t talleres;
  s servicios;
  v_tel text := solo_digitos(p_telefono);
  v_cliente uuid;
  v_prof uuid;
  v_cita citas;
begin
  select * into t from talleres where slug = p_slug;
  if not found then raise exception 'TALLER_NO_ENCONTRADO'; end if;
  select * into s from servicios where id = p_servicio_id and taller_id = t.id and activo;
  if not found then raise exception 'SERVICIO_INVALIDO'; end if;

  if coalesce(p_consentimiento, false) is false then raise exception 'CONSENTIMIENTO_REQUERIDO'; end if;
  if length(v_tel) <> 10 then raise exception 'TELEFONO_INVALIDO'; end if;
  if coalesce(trim(p_nombre), '') = '' then raise exception 'DATOS_INCOMPLETOS'; end if;

  perform pg_advisory_xact_lock(hashtextextended(t.id::text, 0));

  if not exists (
    select 1 from horarios_disponibles(p_slug, p_servicio_id,
                    (p_inicio at time zone t.zona_horaria)::date,
                    (p_inicio at time zone t.zona_horaria)::date,
                    p_profesional_id) h
    where h.inicio = p_inicio
  ) then
    raise exception 'HORARIO_NO_DISPONIBLE';
  end if;

  v_prof := elegir_profesional(t.id, s.id, p_inicio, p_inicio + make_interval(mins => s.duracion_min), p_profesional_id);
  if v_prof is null then raise exception 'HORARIO_NO_DISPONIBLE'; end if;

  insert into clientes (taller_id, nombre, telefono, email, consentimiento_salud)
  values (t.id, trim(p_nombre), v_tel, nullif(trim(p_email), ''), now())
  on conflict (taller_id, telefono) do update
    set nombre = excluded.nombre,
        email  = coalesce(excluded.email, clientes.email),
        consentimiento_salud = now()
  returning id into v_cliente;

  insert into citas (taller_id, cliente_id, servicio_id, profesional_id, duracion_min, primera_vez,
                     inicio, estado, origen, notas)
  values (t.id, v_cliente, s.id, v_prof, s.duracion_min, coalesce(p_primera_vez, false),
          p_inicio,
          case when t.confirmacion_automatica then 'confirmada'::estado_cita else 'pendiente'::estado_cita end,
          'web', nullif(trim(p_notas), ''))
  returning * into v_cita;

  return query select v_cita.id, v_cita.token_cliente, v_cita.estado;
end;
$$;

-- Consulta de la cita por el paciente (reemplaza la del núcleo: sin vehículo, con profesional) --
drop function if exists cita_por_token(uuid);
create function cita_por_token(p_token uuid)
returns table (
  cita_id uuid, inicio timestamptz, estado estado_cita,
  taller_nombre text, taller_slug text, taller_telefono text, taller_direccion text, zona_horaria text,
  servicio_id uuid, servicio_nombre text, vehiculo text, cliente_nombre text,
  profesional_id uuid, profesional text, duracion_min int
)
language sql stable security definer set search_path = public as $$
  select c.id, c.inicio, c.estado,
         t.nombre, t.slug, t.telefono, t.direccion, t.zona_horaria,
         s.id, s.nombre,
         null::text,
         cl.nombre,
         p.id, case when p.id is null then null else p.titulo::text || ' ' || p.nombre end,
         c.duracion_min
  from citas c
  join talleres t   on t.id = c.taller_id
  join servicios s  on s.id = c.servicio_id
  join clientes cl  on cl.id = c.cliente_id
  left join profesionales p on p.id = c.profesional_id
  where c.token_cliente = p_token;
$$;

-- Reprogramar desde el enlace: mismo profesional, mismas reglas.
create or replace function reprogramar_cita_publica(p_token uuid, p_nuevo_inicio timestamptz) returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  c citas;
  t talleres;
begin
  select * into c from citas where token_cliente = p_token;
  if not found or c.estado not in ('pendiente', 'confirmada') or c.inicio <= now() then
    raise exception 'CITA_NO_REPROGRAMABLE';
  end if;
  select * into t from talleres where id = c.taller_id;

  perform pg_advisory_xact_lock(hashtextextended(t.id::text, 0));

  update citas set estado = 'cancelada' where id = c.id;

  if not exists (
    select 1 from horarios_disponibles(t.slug, c.servicio_id,
                    (p_nuevo_inicio at time zone t.zona_horaria)::date,
                    (p_nuevo_inicio at time zone t.zona_horaria)::date,
                    c.profesional_id) h
    where h.inicio = p_nuevo_inicio
  ) then
    raise exception 'HORARIO_NO_DISPONIBLE';
  end if;

  update citas set inicio = p_nuevo_inicio, estado = c.estado where id = c.id;
end;
$$;

-- Citas creadas por el consultorio (teléfono / mostrador) -------------------------------------
-- Como en el núcleo, el personal puede agendar fuera de la regla; la app avisa si no hay espacio.
create or replace function crear_cita_consultorio(
  p_taller_id uuid, p_servicio_id uuid, p_profesional_id uuid, p_inicio timestamptz,
  p_nombre text, p_telefono text, p_email text, p_primera_vez boolean, p_notas text default null
) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare
  s servicios;
  v_tel text := solo_digitos(p_telefono);
  v_cliente uuid;
  v_prof uuid;
  v_cita uuid;
begin
  if not es_miembro(p_taller_id) then raise exception 'SIN_PERMISO'; end if;
  select * into s from servicios where id = p_servicio_id and taller_id = p_taller_id;
  if not found then raise exception 'SERVICIO_INVALIDO'; end if;
  if length(v_tel) <> 10 then raise exception 'TELEFONO_INVALIDO'; end if;
  if coalesce(trim(p_nombre), '') = '' then raise exception 'DATOS_INCOMPLETOS'; end if;

  v_prof := coalesce(p_profesional_id,
                     elegir_profesional(p_taller_id, s.id, p_inicio, p_inicio + make_interval(mins => s.duracion_min)));

  insert into clientes (taller_id, nombre, telefono, email)
  values (p_taller_id, trim(p_nombre), v_tel, nullif(trim(p_email), ''))
  on conflict (taller_id, telefono) do update
    set nombre = excluded.nombre,
        email  = coalesce(excluded.email, clientes.email)
  returning id into v_cliente;

  insert into citas (taller_id, cliente_id, servicio_id, profesional_id, duracion_min, primera_vez,
                     inicio, estado, origen, notas)
  values (p_taller_id, v_cliente, s.id, v_prof, s.duracion_min, coalesce(p_primera_vez, false),
          p_inicio, 'confirmada', 'taller', nullif(trim(p_notas), ''))
  returning id into v_cita;
  return v_cita;
end;
$$;

-- El paciente llegó (equivale a "recibir el auto" en talleres, sin bahía ni estancia).
create or replace function registrar_llegada(p_cita_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare c citas;
begin
  select * into c from citas where id = p_cita_id;
  if not found or not es_miembro(c.taller_id) then raise exception 'SIN_PERMISO'; end if;
  if c.estado not in ('pendiente', 'confirmada') then raise exception 'CITA_NO_RECIBIBLE'; end if;
  update citas set estado = 'recibida' where id = c.id;
end;
$$;

-- Cambiar el profesional de una cita (solo si está libre en ese horario, salvo que el personal lo fuerce).
create or replace function cambiar_profesional(p_cita_id uuid, p_profesional_id uuid, p_forzar boolean default false)
returns void
language plpgsql volatile security definer set search_path = public as $$
declare c citas;
begin
  select * into c from citas where id = p_cita_id;
  if not found or not es_miembro(c.taller_id) then raise exception 'SIN_PERMISO'; end if;
  if p_profesional_id is not null and not coalesce(p_forzar, false)
     and not profesional_libre(p_profesional_id, c.inicio, c.inicio + make_interval(mins => c.duracion_min), c.id) then
    raise exception 'PROFESIONAL_OCUPADO';
  end if;
  update citas set profesional_id = p_profesional_id where id = c.id;
end;
$$;

-- Plantilla de servicios dentales (reemplaza la de talleres) ----------------------------------
create or replace function aplicar_plantilla_servicios(p_taller_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  cat record;
  v_cat uuid;
  i int;
begin
  for cat in
    select * from (values
      (1,  'Prevención',               array['Consulta de valoración','Limpieza dental (profilaxis)','Aplicación de flúor','Selladores'],                    array[30,45,20,30]),
      (2,  'Odontología general',      array['Resina (empaste)','Extracción simple','Curación temporal'],                                                   array[45,45,30]),
      (3,  'Endodoncia',               array['Valoración de endodoncia','Tratamiento de conductos (endodoncia)'],                                          array[30,90]),
      (4,  'Ortodoncia',               array['Valoración de ortodoncia','Colocación de brackets','Ajuste de brackets','Seguimiento de alineadores'],         array[30,90,30,30]),
      (5,  'Periodoncia',              array['Valoración periodontal','Raspado y alisado radicular'],                                                       array[30,60]),
      (6,  'Prótesis y rehabilitación',array['Corona','Puente fijo','Prótesis removible'],                                                                  array[60,60,45]),
      (7,  'Cirugía',                  array['Extracción de muela del juicio','Valoración de implante dental'],                                            array[90,30]),
      (8,  'Estética',                 array['Blanqueamiento dental','Valoración de carillas'],                                                             array[60,30]),
      (9,  'Odontopediatría',          array['Consulta infantil','Limpieza infantil'],                                                                      array[30,30]),
      (10, 'Urgencias',                array['Urgencia dental (dolor o fractura)'],                                                                         array[30])
    ) as x(orden, nombre, servicios, duraciones)
  loop
    insert into categorias_servicio (taller_id, nombre, orden)
    values (p_taller_id, cat.nombre, cat.orden)
    on conflict (taller_id, nombre) do update set orden = excluded.orden
    returning id into v_cat;

    for i in 1 .. array_length(cat.servicios, 1) loop
      insert into servicios (taller_id, categoria_id, nombre, tipo, duracion_min, orden)
      select p_taller_id, v_cat, cat.servicios[i], 'espera', cat.duraciones[i], i
      where not exists (select 1 from servicios where taller_id = p_taller_id and nombre = cat.servicios[i]);
    end loop;
  end loop;
end;
$$;
revoke execute on function aplicar_plantilla_servicios(uuid) from public, anon, authenticated;
grant execute on function aplicar_plantilla_servicios(uuid) to service_role;

-- Alta de consultorios: horario típico L–V 9–19, S 9–14; 2 sillones.
create or replace function crear_taller(p_nombre text, p_slug text) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'SIN_SESION'; end if;
  if exists (select 1 from talleres where slug = lower(trim(p_slug))) then raise exception 'SLUG_OCUPADO'; end if;

  insert into talleres (nombre, slug, bahias_total, intervalo_min, cupo_por_bloque, color_marca)
  values (trim(p_nombre), lower(trim(p_slug)), 2, 30, 1, '#1D5C68') returning id into v_id;
  insert into usuarios_taller (taller_id, auth_user_id, rol, nombre)
  values (v_id, auth.uid(), 'dueno', nombre_usuario_actual());

  insert into horario_taller (taller_id, dia_semana, abre, cierra)
  select v_id, d, '09:00', case when d = 6 then '14:00'::time else '19:00'::time end
  from generate_series(1, 6) d;

  perform aplicar_plantilla_servicios(v_id);

  insert into suscripciones (taller_id, estado, vence_en) values (v_id, 'prueba', now() + interval '15 days');
  return v_id;
end;
$$;

-- Funciones de talleres que no aplican en dental --------------------------------------------
revoke execute on function crear_cita_publica(text, uuid, timestamptz, text, text, text, text, text, int, text, text) from public, anon, authenticated;
revoke execute on function crear_cita_taller(uuid, uuid, timestamptz, text, text, text, text, text, int, text, text) from public, anon, authenticated;
revoke execute on function recibir_cita(uuid, int, date) from public, anon, authenticated;

-- Permisos ----------------------------------------------------------------------------------
revoke execute on function profesional_atiende(uuid, uuid) from public, anon;
revoke execute on function profesional_libre(uuid, timestamptz, timestamptz, uuid) from public, anon;
revoke execute on function sillones_ocupados(uuid, timestamptz, timestamptz, uuid) from public, anon;
revoke execute on function elegir_profesional(uuid, uuid, timestamptz, timestamptz, uuid, uuid) from public, anon;
grant execute on function profesional_atiende(uuid, uuid) to authenticated;
grant execute on function profesional_libre(uuid, timestamptz, timestamptz, uuid) to authenticated;
grant execute on function sillones_ocupados(uuid, timestamptz, timestamptz, uuid) to authenticated;

revoke execute on function horarios_disponibles(text, uuid, date, date, uuid) from public;
revoke execute on function profesionales_publicos(text) from public;
revoke execute on function crear_cita_dental(text, uuid, uuid, timestamptz, text, text, text, boolean, text, boolean) from public;
revoke execute on function cita_por_token(uuid) from public;
revoke execute on function crear_cita_consultorio(uuid, uuid, uuid, timestamptz, text, text, text, boolean, text) from public, anon;
revoke execute on function registrar_llegada(uuid) from public, anon;
revoke execute on function cambiar_profesional(uuid, uuid, boolean) from public, anon;

grant execute on function horarios_disponibles(text, uuid, date, date, uuid) to anon, authenticated;
grant execute on function profesionales_publicos(text) to anon, authenticated;
grant execute on function crear_cita_dental(text, uuid, uuid, timestamptz, text, text, text, boolean, text, boolean) to anon, authenticated;
grant execute on function cita_por_token(uuid) to anon, authenticated;
grant execute on function reprogramar_cita_publica(uuid, timestamptz) to anon, authenticated;
grant execute on function crear_cita_consultorio(uuid, uuid, uuid, timestamptz, text, text, text, boolean, text) to authenticated;
grant execute on function registrar_llegada(uuid) to authenticated;
grant execute on function cambiar_profesional(uuid, uuid, boolean) to authenticated;
