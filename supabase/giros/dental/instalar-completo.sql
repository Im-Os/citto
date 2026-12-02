-- CITTO DENTAL — Instalación completa de la base (generado: núcleo + módulo dental + datos de ejemplo).
-- Ejecutar UNA vez en un proyecto de Supabase vacío. Fuente: supabase/migrations/*, supabase/giros/dental/*.

-- MYRAC APPOINTMENTS — Esquema base
-- Multi-taller: toda tabla de negocio lleva taller_id.
-- Nombres alineados con MYRAC OS (talleres, clientes, vehiculos, servicios) para la integración futura.

create type rol_taller as enum ('dueno', 'recepcion', 'mecanico');
create type tipo_servicio as enum ('espera', 'deja_auto');
create type estado_cita as enum ('pendiente', 'confirmada', 'recibida', 'cancelada', 'no_asistio');
create type origen_cita as enum ('web', 'taller');
create type estado_estancia as enum ('diagnostico', 'esperando_refacciones', 'en_reparacion', 'listo', 'entregado');
create type estado_suscripcion as enum ('prueba', 'activa', 'vencida', 'cancelada');

-- Talleres ------------------------------------------------------------------
create table talleres (
  id                       uuid primary key default gen_random_uuid(),
  nombre                   text not null,
  slug                     text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  telefono                 text,
  direccion                text,
  zona_horaria             text not null default 'America/Mexico_City',
  -- Configuración del negocio (editable por el taller)
  bahias_total             int  not null default 5  check (bahias_total between 1 and 200),
  intervalo_min            int  not null default 30 check (intervalo_min in (15, 20, 30, 45, 60, 90, 120)),
  cupo_por_bloque          int  not null default 1  check (cupo_por_bloque between 1 and 50),
  dias_anticipacion_max    int  not null default 30 check (dias_anticipacion_max between 1 and 180),
  confirmacion_automatica  boolean not null default true,
  creado_en                timestamptz not null default now()
);

create table horario_taller (
  taller_id   uuid not null references talleres(id) on delete cascade,
  dia_semana  smallint not null check (dia_semana between 1 and 7), -- 1 = lunes ... 7 = domingo (ISO)
  abre        time not null,
  cierra      time not null,
  primary key (taller_id, dia_semana),
  check (cierra > abre)
);

create table bloqueos (
  id         uuid primary key default gen_random_uuid(),
  taller_id  uuid not null references talleres(id) on delete cascade,
  inicio     timestamptz not null,
  fin        timestamptz not null,
  motivo     text,
  check (fin > inicio)
);
create index on bloqueos (taller_id, inicio);

create table usuarios_taller (
  taller_id     uuid not null references talleres(id) on delete cascade,
  auth_user_id  uuid not null references auth.users(id) on delete cascade,
  rol           rol_taller not null default 'recepcion',
  nombre        text,
  primary key (taller_id, auth_user_id)
);
create index on usuarios_taller (auth_user_id);

-- Clientes y vehículos -------------------------------------------------------
create table clientes (
  id         uuid primary key default gen_random_uuid(),
  taller_id  uuid not null references talleres(id) on delete cascade,
  nombre     text not null,
  telefono   text not null,           -- solo dígitos, 10 en México
  email      text,
  creado_en  timestamptz not null default now(),
  unique (taller_id, telefono)
);

create table vehiculos (
  id          uuid primary key default gen_random_uuid(),
  taller_id   uuid not null references talleres(id) on delete cascade,
  cliente_id  uuid not null references clientes(id) on delete cascade,
  marca       text not null,
  modelo      text not null,
  anio        smallint check (anio between 1950 and 2100),
  placas      text,
  vin         text,
  creado_en   timestamptz not null default now()
);
create index on vehiculos (cliente_id);

-- Catálogo de servicios ------------------------------------------------------
create table categorias_servicio (
  id         uuid primary key default gen_random_uuid(),
  taller_id  uuid not null references talleres(id) on delete cascade,
  nombre     text not null,
  orden      int not null default 0,
  unique (taller_id, nombre)
);

create table servicios (
  id            uuid primary key default gen_random_uuid(),
  taller_id     uuid not null references talleres(id) on delete cascade,
  categoria_id  uuid references categorias_servicio(id) on delete set null,
  nombre        text not null,
  tipo          tipo_servicio not null default 'deja_auto',
  activo        boolean not null default true,
  orden         int not null default 0
);
create index on servicios (taller_id, activo);

-- Citas y estancias ----------------------------------------------------------
create table citas (
  id             uuid primary key default gen_random_uuid(),
  taller_id      uuid not null references talleres(id) on delete cascade,
  cliente_id     uuid not null references clientes(id) on delete restrict,
  vehiculo_id    uuid not null references vehiculos(id) on delete restrict,
  servicio_id    uuid not null references servicios(id) on delete restrict,
  inicio         timestamptz not null,
  estado         estado_cita not null default 'pendiente',
  origen         origen_cita not null default 'web',
  notas          text,
  token_cliente  uuid not null unique default gen_random_uuid(), -- enlace para cancelar/reprogramar
  creado_en      timestamptz not null default now()
);
create index on citas (taller_id, inicio);

-- Estancia = el auto dentro del taller ocupando una bahía.
-- En la integración con MYRAC OS equivale a una orden de trabajo.
create table estancias (
  id               uuid primary key default gen_random_uuid(),
  taller_id        uuid not null references talleres(id) on delete cascade,
  cita_id          uuid unique references citas(id) on delete set null,
  vehiculo_id      uuid not null references vehiculos(id) on delete restrict,
  bahia            int check (bahia >= 1),
  ingreso          timestamptz not null default now(),
  salida_estimada  date,          -- null = desconocida → cuenta como ocupada
  salida_real      timestamptz,
  estado           estado_estancia not null default 'diagnostico',
  notas            text
);
create index on estancias (taller_id) where salida_real is null;
-- Una bahía no puede tener dos autos al mismo tiempo
create unique index estancias_bahia_unica on estancias (taller_id, bahia) where salida_real is null and bahia is not null;

-- Suscripciones (Stripe se conecta en una fase posterior) --------------------
create table planes (
  id              text primary key,         -- 'basico', 'pro', ...
  nombre          text not null,
  precio_mensual  numeric(10,2) not null,
  moneda          text not null default 'MXN',
  stripe_price_id text,
  activo          boolean not null default true
);

create table suscripciones (
  taller_id               uuid primary key references talleres(id) on delete cascade,
  plan_id                 text references planes(id),
  estado                  estado_suscripcion not null default 'prueba',
  vence_en                timestamptz,
  stripe_customer_id      text,
  stripe_subscription_id  text
);
-- MYRAC APPOINTMENTS — Lógica de negocio
-- Regla de disponibilidad (Fase 1, decisiones D2, D4, D6):
--   Un bloque se ofrece si:
--   1) está dentro del horario y no choca con un bloqueo,
--   2) las citas activas en ese bloque < cupo_por_bloque,
--   3) si el servicio deja el auto: bahías ocupadas proyectadas ese día < bahias_total.
--   Bahías ocupadas proyectadas(fecha) =
--     autos dentro (sin salida real) cuya salida estimada es desconocida, ya vencida o >= fecha
--     + citas activas de servicios "deja_auto" para esa fecha (aún no recibidas).

-- Utilidades -----------------------------------------------------------------
create or replace function solo_digitos(p text) returns text
language sql immutable as $$ select regexp_replace(coalesce(p, ''), '\D', '', 'g') $$;

create or replace function hoy_taller(p_taller talleres) returns date
language sql stable as $$ select (now() at time zone p_taller.zona_horaria)::date $$;

-- Membresía (usada por RLS) ---------------------------------------------------
create or replace function es_miembro(p_taller uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from usuarios_taller
                 where taller_id = p_taller and auth_user_id = auth.uid());
$$;

create or replace function es_dueno(p_taller uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from usuarios_taller
                 where taller_id = p_taller and auth_user_id = auth.uid() and rol = 'dueno');
$$;

-- Bahías ocupadas proyectadas para una fecha -----------------------------------
create or replace function bahias_ocupadas(p_taller_id uuid, p_fecha date) returns int
language sql stable security definer set search_path = public as $$
  with t as (select * from talleres where id = p_taller_id)
  select
    (select count(*) from estancias e, t
      where e.taller_id = t.id and e.salida_real is null
        and (e.salida_estimada is null
             or e.salida_estimada < hoy_taller(t)      -- vencida: la estimación falló, se considera ocupada
             or e.salida_estimada >= p_fecha))::int
  + (select count(*) from citas c join servicios s on s.id = c.servicio_id, t
      where c.taller_id = t.id
        and c.estado in ('pendiente', 'confirmada')
        and s.tipo = 'deja_auto'
        and (c.inicio at time zone t.zona_horaria)::date = p_fecha)::int;
$$;

-- Horarios disponibles (página pública) ----------------------------------------
create or replace function horarios_disponibles(
  p_slug text, p_servicio_id uuid, p_desde date, p_hasta date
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

  -- Taller sin suscripción vigente no recibe citas en línea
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
    select dias.fecha,
           ((dias.fecha + h.abre + make_interval(mins => n * t.intervalo_min)) at time zone t.zona_horaria) as b_inicio
    from dias
    join horario_taller h on h.taller_id = t.id and h.dia_semana = extract(isodow from dias.fecha)
    cross join lateral generate_series(
      0, (extract(epoch from (h.cierra - h.abre)) / 60 / t.intervalo_min)::int - 1
    ) as n
  ),
  ocupacion_dia as (
    select fecha, bahias_ocupadas(t.id, fecha) as ocupadas
    from (select distinct fecha from bloques) f
  )
  select b.b_inicio,
         (t.cupo_por_bloque - (
            select count(*) from citas c
            where c.taller_id = t.id
              and c.estado in ('pendiente', 'confirmada', 'recibida')
              and c.inicio >= b.b_inicio
              and c.inicio <  b.b_inicio + make_interval(mins => t.intervalo_min)
         ))::int as libres
  from bloques b
  join ocupacion_dia o on o.fecha = b.fecha
  where b.b_inicio > now()
    and not exists (
      select 1 from bloqueos bl
      where bl.taller_id = t.id
        and bl.inicio < b.b_inicio + make_interval(mins => t.intervalo_min)
        and bl.fin    > b.b_inicio)
    and (s.tipo = 'espera' or o.ocupadas < t.bahias_total)
    and (t.cupo_por_bloque - (
            select count(*) from citas c
            where c.taller_id = t.id
              and c.estado in ('pendiente', 'confirmada', 'recibida')
              and c.inicio >= b.b_inicio
              and c.inicio <  b.b_inicio + make_interval(mins => t.intervalo_min))) > 0
  order by b.b_inicio;
end;
$$;

-- Reserva pública ------------------------------------------------------------
-- Bloqueo por taller para que dos clientes no tomen el último lugar al mismo tiempo.
create or replace function crear_cita_publica(
  p_slug text, p_servicio_id uuid, p_inicio timestamptz,
  p_nombre text, p_telefono text, p_email text,
  p_marca text, p_modelo text, p_anio int, p_placas text,
  p_notas text default null
) returns table (cita_id uuid, token uuid, estado estado_cita)
language plpgsql volatile security definer set search_path = public as $$
declare
  t talleres;
  v_tel text := solo_digitos(p_telefono);
  v_placas text := nullif(upper(regexp_replace(coalesce(p_placas, ''), '[^A-Za-z0-9]', '', 'g')), '');
  v_cliente uuid;
  v_vehiculo uuid;
  v_cita citas;
begin
  select * into t from talleres where slug = p_slug;
  if not found then raise exception 'TALLER_NO_ENCONTRADO'; end if;

  if length(v_tel) <> 10 then raise exception 'TELEFONO_INVALIDO'; end if;
  if coalesce(trim(p_nombre), '') = '' or coalesce(trim(p_marca), '') = '' or coalesce(trim(p_modelo), '') = '' then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(t.id::text, 0));

  if not exists (
    select 1 from horarios_disponibles(p_slug, p_servicio_id,
                    (p_inicio at time zone t.zona_horaria)::date,
                    (p_inicio at time zone t.zona_horaria)::date) h
    where h.inicio = p_inicio
  ) then
    raise exception 'HORARIO_NO_DISPONIBLE';
  end if;

  insert into clientes (taller_id, nombre, telefono, email)
  values (t.id, trim(p_nombre), v_tel, nullif(trim(p_email), ''))
  on conflict (taller_id, telefono) do update
    set nombre = excluded.nombre,
        email  = coalesce(excluded.email, clientes.email)
  returning id into v_cliente;

  select v.id into v_vehiculo from vehiculos v
  where v.cliente_id = v_cliente
    and ((v_placas is not null and v.placas = v_placas)
      or (v_placas is null and lower(v.marca) = lower(trim(p_marca))
          and lower(v.modelo) = lower(trim(p_modelo)) and v.anio is not distinct from p_anio::smallint))
  limit 1;

  if v_vehiculo is null then
    insert into vehiculos (taller_id, cliente_id, marca, modelo, anio, placas)
    values (t.id, v_cliente, trim(p_marca), trim(p_modelo), p_anio, v_placas)
    returning id into v_vehiculo;
  end if;

  insert into citas (taller_id, cliente_id, vehiculo_id, servicio_id, inicio, estado, origen, notas)
  values (t.id, v_cliente, v_vehiculo, p_servicio_id, p_inicio,
          case when t.confirmacion_automatica then 'confirmada'::estado_cita else 'pendiente'::estado_cita end,
          'web', nullif(trim(p_notas), ''))
  returning * into v_cita;

  return query select v_cita.id, v_cita.token_cliente, v_cita.estado;
end;
$$;

-- Consulta de la cita por el cliente (enlace con token) -----------------------
create or replace function cita_por_token(p_token uuid)
returns table (
  cita_id uuid, inicio timestamptz, estado estado_cita,
  taller_nombre text, taller_slug text, taller_telefono text, taller_direccion text, zona_horaria text,
  servicio_id uuid, servicio_nombre text, vehiculo text, cliente_nombre text
)
language sql stable security definer set search_path = public as $$
  select c.id, c.inicio, c.estado,
         t.nombre, t.slug, t.telefono, t.direccion, t.zona_horaria,
         s.id, s.nombre,
         concat_ws(' ', v.marca, v.modelo, v.anio::text, nullif('· ' || v.placas, '· ')),
         cl.nombre
  from citas c
  join talleres t   on t.id = c.taller_id
  join servicios s  on s.id = c.servicio_id
  join vehiculos v  on v.id = c.vehiculo_id
  join clientes cl  on cl.id = c.cliente_id
  where c.token_cliente = p_token;
$$;

create or replace function cancelar_cita_publica(p_token uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  update citas set estado = 'cancelada'
  where token_cliente = p_token and estado in ('pendiente', 'confirmada') and inicio > now();
  if not found then raise exception 'CITA_NO_CANCELABLE'; end if;
end;
$$;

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

  -- Se libera su lugar actual mientras se valida el nuevo; si falla, todo se revierte.
  update citas set estado = 'cancelada' where id = c.id;

  if not exists (
    select 1 from horarios_disponibles(t.slug, c.servicio_id,
                    (p_nuevo_inicio at time zone t.zona_horaria)::date,
                    (p_nuevo_inicio at time zone t.zona_horaria)::date) h
    where h.inicio = p_nuevo_inicio
  ) then
    raise exception 'HORARIO_NO_DISPONIBLE';
  end if;

  update citas set inicio = p_nuevo_inicio, estado = c.estado where id = c.id;
end;
$$;

-- Operación del taller ---------------------------------------------------------
-- Recibir el auto: la cita pasa a "recibida" y se abre la estancia en una bahía.
create or replace function recibir_cita(p_cita_id uuid, p_bahia int, p_salida_estimada date default null)
returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare
  c citas;
  t talleres;
  v_estancia uuid;
begin
  select * into c from citas where id = p_cita_id;
  if not found or not es_miembro(c.taller_id) then raise exception 'SIN_PERMISO'; end if;
  if c.estado not in ('pendiente', 'confirmada') then raise exception 'CITA_NO_RECIBIBLE'; end if;
  select * into t from talleres where id = c.taller_id;
  if p_bahia is not null and (p_bahia < 1 or p_bahia > t.bahias_total) then raise exception 'BAHIA_INVALIDA'; end if;

  update citas set estado = 'recibida' where id = c.id;
  insert into estancias (taller_id, cita_id, vehiculo_id, bahia, salida_estimada)
  values (c.taller_id, c.id, c.vehiculo_id, p_bahia, p_salida_estimada)
  returning id into v_estancia;
  return v_estancia;
end;
$$;

-- Entregar el auto: libera la bahía.
create or replace function entregar_auto(p_estancia_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare e estancias;
begin
  select * into e from estancias where id = p_estancia_id;
  if not found or not es_miembro(e.taller_id) then raise exception 'SIN_PERMISO'; end if;
  update estancias set estado = 'entregado', salida_real = now() where id = e.id and salida_real is null;
end;
$$;

-- Alta de talleres (onboarding SaaS) ------------------------------------------
create or replace function aplicar_plantilla_servicios(p_taller_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  cat record;
  v_cat uuid;
  i int;
begin
  for cat in
    select * from (values
      (1,  'Mantenimiento', array['Cambio de aceite y filtro','Afinación','Servicio mayor','Servicio por kilometraje','Cambio de filtros de aire y cabina','Revisión de niveles','Revisión antes de viaje']),
      (2,  'Frenos', array['Cambio de balatas','Rectificado de discos o tambores','Servicio completo de frenos','Cambio de líquido de frenos']),
      (3,  'Suspensión y dirección', array['Diagnóstico de suspensión','Amortiguadores','Rótulas, terminales y bujes','Dirección hidráulica o eléctrica','Alineación y balanceo']),
      (4,  'Motor', array['Diagnóstico de motor','Banda o cadena de distribución','Fugas y juntas','Empaque de cabeza','Ajuste de motor']),
      (5,  'Transmisión', array['Servicio de transmisión mecatrónica (DSG / doble embrague)','Reparación de transmisión mecatrónica','Clutch']),
      (6,  'Enfriamiento', array['Servicio de anticongelante','Radiador, termostato o bomba de agua','Ventiladores']),
      (7,  'Eléctrico y electrónico', array['Diagnóstico con escáner','Batería','Alternador o marcha','Fallas eléctricas','Programación de llaves o módulos','Focos y luces']),
      (8,  'Inyección y combustible', array['Limpieza de inyectores','Limpieza de cuerpo de aceleración','Bomba de gasolina']),
      (9,  'Escape', array['Reparación de escape o catalizador']),
      (10, 'Multimedia y accesorios', array['Instalación de estéreo, CarPlay o Android Auto','Cámaras y sensores']),
      (11, 'Otros', array['Revisión antes de comprar un auto','Revisión para verificación','Llantas'])
    ) as x(orden, nombre, servicios)
  loop
    insert into categorias_servicio (taller_id, nombre, orden)
    values (p_taller_id, cat.nombre, cat.orden)
    on conflict (taller_id, nombre) do update set orden = excluded.orden
    returning id into v_cat;

    for i in 1 .. array_length(cat.servicios, 1) loop
      insert into servicios (taller_id, categoria_id, nombre, tipo, orden)
      select p_taller_id, v_cat, cat.servicios[i], 'deja_auto', i
      where not exists (select 1 from servicios where taller_id = p_taller_id and nombre = cat.servicios[i]);
    end loop;
  end loop;
end;
$$;

-- Un usuario autenticado crea su taller y queda como dueño.
create or replace function crear_taller(p_nombre text, p_slug text) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'SIN_SESION'; end if;

  insert into talleres (nombre, slug) values (trim(p_nombre), lower(trim(p_slug))) returning id into v_id;
  insert into usuarios_taller (taller_id, auth_user_id, rol) values (v_id, auth.uid(), 'dueno');

  insert into horario_taller (taller_id, dia_semana, abre, cierra)
  select v_id, d, '09:00', case when d = 6 then '14:00'::time else '18:00'::time end
  from generate_series(1, 6) d;

  perform aplicar_plantilla_servicios(v_id);

  insert into suscripciones (taller_id, estado, vence_en) values (v_id, 'prueba', now() + interval '30 days');
  return v_id;
end;
$$;

revoke execute on function aplicar_plantilla_servicios(uuid) from public;
-- MYRAC APPOINTMENTS — Seguridad (Row Level Security)
-- Público (anon): solo lee datos de vitrina del taller y usa las funciones de reserva.
-- Personal del taller: ve y opera únicamente los datos de SU taller.
-- Dueño: además edita la configuración del negocio y el catálogo.

alter table talleres            enable row level security;
alter table horario_taller      enable row level security;
alter table bloqueos            enable row level security;
alter table usuarios_taller     enable row level security;
alter table clientes            enable row level security;
alter table vehiculos           enable row level security;
alter table categorias_servicio enable row level security;
alter table servicios           enable row level security;
alter table citas               enable row level security;
alter table estancias           enable row level security;
alter table planes              enable row level security;
alter table suscripciones       enable row level security;

-- Vitrina pública
create policy talleres_lectura_publica   on talleres            for select using (true);
create policy horario_lectura_publica    on horario_taller      for select using (true);
create policy categorias_lectura_publica on categorias_servicio for select using (true);
create policy servicios_lectura_publica  on servicios           for select using (activo or es_miembro(taller_id));
create policy planes_lectura_publica     on planes              for select using (activo);

-- Configuración del negocio: solo el dueño
create policy talleres_dueno_edita on talleres for update
  using (es_dueno(id)) with check (es_dueno(id));
create policy horario_dueno on horario_taller for all
  using (es_dueno(taller_id)) with check (es_dueno(taller_id));
create policy categorias_dueno on categorias_servicio for all
  using (es_dueno(taller_id)) with check (es_dueno(taller_id));
create policy servicios_dueno on servicios for all
  using (es_dueno(taller_id)) with check (es_dueno(taller_id));

-- Equipo del taller
create policy usuarios_ver_equipo on usuarios_taller for select using (es_miembro(taller_id));
create policy usuarios_dueno_gestiona on usuarios_taller for all
  using (es_dueno(taller_id)) with check (es_dueno(taller_id));

-- Operación diaria: cualquier miembro del taller
create policy bloqueos_miembros  on bloqueos  for all using (es_miembro(taller_id)) with check (es_miembro(taller_id));
create policy clientes_miembros  on clientes  for all using (es_miembro(taller_id)) with check (es_miembro(taller_id));
create policy vehiculos_miembros on vehiculos for all using (es_miembro(taller_id)) with check (es_miembro(taller_id));
create policy citas_miembros     on citas     for all using (es_miembro(taller_id)) with check (es_miembro(taller_id));
create policy estancias_miembros on estancias for all using (es_miembro(taller_id)) with check (es_miembro(taller_id));

-- Suscripción: el taller la ve; solo el servidor (webhook de Stripe con service_role) la modifica
create policy suscripcion_miembros_ven on suscripciones for select using (es_miembro(taller_id));

-- Permisos de funciones
revoke execute on function horarios_disponibles(text, uuid, date, date) from public;
revoke execute on function crear_cita_publica(text, uuid, timestamptz, text, text, text, text, text, int, text, text) from public;
revoke execute on function cita_por_token(uuid) from public;
revoke execute on function cancelar_cita_publica(uuid) from public;
revoke execute on function reprogramar_cita_publica(uuid, timestamptz) from public;
revoke execute on function recibir_cita(uuid, int, date) from public;
revoke execute on function entregar_auto(uuid) from public;
revoke execute on function crear_taller(text, text) from public;
revoke execute on function bahias_ocupadas(uuid, date) from public;

grant execute on function horarios_disponibles(text, uuid, date, date) to anon, authenticated;
grant execute on function crear_cita_publica(text, uuid, timestamptz, text, text, text, text, text, int, text, text) to anon, authenticated;
grant execute on function cita_por_token(uuid) to anon, authenticated;
grant execute on function cancelar_cita_publica(uuid) to anon, authenticated;
grant execute on function reprogramar_cita_publica(uuid, timestamptz) to anon, authenticated;
grant execute on function recibir_cita(uuid, int, date) to authenticated;
grant execute on function entregar_auto(uuid) to authenticated;
grant execute on function crear_taller(text, text) to authenticated;
grant execute on function bahias_ocupadas(uuid, date) to authenticated;

-- Tiempo real: la agenda y el tablero de bahías se actualizan solos (solo existe en Supabase)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table citas, estancias;
  end if;
end $$;
-- MYRAC APPOINTMENTS — Confirmación automática como opción de la configuración del negocio
--
-- talleres.confirmacion_automatica (editable solo por el dueño, ver política talleres_dueno_edita):
--   activada    → la cita en línea nace "confirmada".
--   desactivada → la cita nace "pendiente" y el taller la confirma (confirmar_cita) o la cancela.
-- En ambos casos la cita aparta su lugar desde que se crea: una cita pendiente
-- ocupa cupo y bahía igual que una confirmada, para evitar sobrecupo.

-- Valor inicial: confirmación a mano (decisión de Oscar, 26-nov-2026).
-- Al crear la cuenta, la app sugiere que se puede activar la confirmación automática.
alter table talleres alter column confirmacion_automatica set default false;

comment on column talleres.confirmacion_automatica is
  'Configuración del negocio: true = las citas en línea se confirman solas; false = el taller las confirma a mano.';

-- El taller confirma una cita pendiente ----------------------------------------
create or replace function confirmar_cita(p_cita_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare c citas;
begin
  select * into c from citas where id = p_cita_id;
  if not found or not es_miembro(c.taller_id) then raise exception 'SIN_PERMISO'; end if;
  if c.estado <> 'pendiente' then raise exception 'CITA_NO_CONFIRMABLE'; end if;
  update citas set estado = 'confirmada' where id = c.id;
end;
$$;

-- Reprogramar por enlace: si el taller confirma a mano, la cita movida vuelve a
-- "pendiente" para que el taller apruebe el nuevo horario.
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

  -- Se libera su lugar actual mientras se valida el nuevo; si falla, todo se revierte.
  update citas set estado = 'cancelada' where id = c.id;

  if not exists (
    select 1 from horarios_disponibles(t.slug, c.servicio_id,
                    (p_nuevo_inicio at time zone t.zona_horaria)::date,
                    (p_nuevo_inicio at time zone t.zona_horaria)::date) h
    where h.inicio = p_nuevo_inicio
  ) then
    raise exception 'HORARIO_NO_DISPONIBLE';
  end if;

  update citas
  set inicio = p_nuevo_inicio,
      estado = case when t.confirmacion_automatica then 'confirmada'::estado_cita else 'pendiente'::estado_cita end
  where id = c.id;
end;
$$;

revoke execute on function confirmar_cita(uuid) from public;
grant execute on function confirmar_cita(uuid) to authenticated;
-- MYRAC APPOINTMENTS — Soporte para la app web (interfaz v1)
--   * Identidad visual por taller (color de marca, descripción).
--   * Slugs reservados por las rutas de la app.
--   * Códigos de alta: reclamar un taller ya cargado (p. ej. MYRAC) desde la app.
--   * Citas creadas por el taller (teléfono / mostrador / auto que llega sin cita).
--   * Equipo del taller y datos públicos de la página de reservas.

-- Identidad visual ---------------------------------------------------------------
alter table talleres add column if not exists color_marca text not null default '#E11D2E'
  check (color_marca ~ '^#[0-9A-Fa-f]{6}$');
alter table talleres add column if not exists descripcion text;

alter table talleres add constraint talleres_slug_no_reservado check (slug not in (
  'panel', 'entrar', 'registro', 'alta', 'cita', 'api', 'admin', 'app', 'login', 'salir',
  'auth', 'precios', 'ayuda', 'soporte', 'manifest', 'icon', 'favicon', 'robots', 'sitemap'
));

-- Nombre visible del miembro al crear su taller ------------------------------------
create or replace function nombre_usuario_actual() returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(trim(u.raw_user_meta_data->>'nombre'), ''), u.email)
  from auth.users u where u.id = auth.uid();
$$;

create or replace function crear_taller(p_nombre text, p_slug text) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'SIN_SESION'; end if;
  if exists (select 1 from talleres where slug = lower(trim(p_slug))) then raise exception 'SLUG_OCUPADO'; end if;

  insert into talleres (nombre, slug) values (trim(p_nombre), lower(trim(p_slug))) returning id into v_id;
  insert into usuarios_taller (taller_id, auth_user_id, rol, nombre)
  values (v_id, auth.uid(), 'dueno', nombre_usuario_actual());

  insert into horario_taller (taller_id, dia_semana, abre, cierra)
  select v_id, d, '09:00', case when d = 6 then '14:00'::time else '18:00'::time end
  from generate_series(1, 6) d;

  perform aplicar_plantilla_servicios(v_id);

  insert into suscripciones (taller_id, estado, vence_en) values (v_id, 'prueba', now() + interval '30 days');
  return v_id;
end;
$$;

create or replace function slug_disponible(p_slug text) returns boolean
language sql stable security definer set search_path = public as $$
  select lower(trim(p_slug)) ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     and lower(trim(p_slug)) not in ('panel','entrar','registro','alta','cita','api','admin','app','login','salir',
                                     'auth','precios','ayuda','soporte','manifest','icon','favicon','robots','sitemap')
     and not exists (select 1 from talleres where slug = lower(trim(p_slug)));
$$;

-- Talleres del usuario (selector del panel) --------------------------------------
create or replace function mis_talleres()
returns table (taller_id uuid, nombre text, slug text, rol rol_taller, color_marca text, zona_horaria text)
language sql stable security definer set search_path = public as $$
  select t.id, t.nombre, t.slug, u.rol, t.color_marca, t.zona_horaria
  from usuarios_taller u join talleres t on t.id = u.taller_id
  where u.auth_user_id = auth.uid()
  order by t.nombre;
$$;

-- Códigos de alta ------------------------------------------------------------------
create table if not exists codigos_alta (
  codigo     text primary key,
  taller_id  uuid not null references talleres(id) on delete cascade,
  rol        rol_taller not null default 'dueno',
  creado_en  timestamptz not null default now(),
  usado_en   timestamptz,
  usado_por  uuid references auth.users(id) on delete set null
);
alter table codigos_alta enable row level security; -- sin políticas: solo se usa mediante funciones

create or replace function reclamar_taller(p_codigo text) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare c codigos_alta;
begin
  if auth.uid() is null then raise exception 'SIN_SESION'; end if;
  select * into c from codigos_alta
  where codigo = upper(trim(p_codigo)) and usado_en is null
  for update;
  if not found then raise exception 'CODIGO_INVALIDO'; end if;

  insert into usuarios_taller (taller_id, auth_user_id, rol, nombre)
  values (c.taller_id, auth.uid(), c.rol, nombre_usuario_actual())
  on conflict (taller_id, auth_user_id) do update set rol = excluded.rol;

  update codigos_alta set usado_en = now(), usado_por = auth.uid() where codigo = c.codigo;
  return c.taller_id;
end;
$$;

-- Página pública ---------------------------------------------------------------------
create or replace function taller_publico(p_slug text)
returns table (
  id uuid, nombre text, slug text, telefono text, direccion text, descripcion text,
  color_marca text, zona_horaria text, intervalo_min int, dias_anticipacion_max int,
  confirmacion_automatica boolean, acepta_citas boolean
)
language sql stable security definer set search_path = public as $$
  select t.id, t.nombre, t.slug, t.telefono, t.direccion, t.descripcion,
         t.color_marca, t.zona_horaria, t.intervalo_min, t.dias_anticipacion_max,
         t.confirmacion_automatica,
         exists (select 1 from suscripciones su where su.taller_id = t.id
                 and su.estado in ('prueba', 'activa')
                 and (su.vence_en is null or su.vence_en > now()))
  from talleres t where t.slug = lower(p_slug);
$$;

-- Citas creadas por el taller ------------------------------------------------------
-- El taller puede agendar fuera de la regla de disponibilidad (decide el personal);
-- la app avisa cuando el horario no tiene espacio.
create or replace function crear_cita_taller(
  p_taller_id uuid, p_servicio_id uuid, p_inicio timestamptz,
  p_nombre text, p_telefono text, p_email text,
  p_marca text, p_modelo text, p_anio int, p_placas text,
  p_notas text default null
) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare
  v_tel text := solo_digitos(p_telefono);
  v_placas text := nullif(upper(regexp_replace(coalesce(p_placas, ''), '[^A-Za-z0-9]', '', 'g')), '');
  v_cliente uuid;
  v_vehiculo uuid;
  v_cita uuid;
begin
  if not es_miembro(p_taller_id) then raise exception 'SIN_PERMISO'; end if;
  if not exists (select 1 from servicios where id = p_servicio_id and taller_id = p_taller_id) then
    raise exception 'SERVICIO_INVALIDO';
  end if;
  if length(v_tel) <> 10 then raise exception 'TELEFONO_INVALIDO'; end if;
  if coalesce(trim(p_nombre), '') = '' or coalesce(trim(p_marca), '') = '' or coalesce(trim(p_modelo), '') = '' then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  insert into clientes (taller_id, nombre, telefono, email)
  values (p_taller_id, trim(p_nombre), v_tel, nullif(trim(p_email), ''))
  on conflict (taller_id, telefono) do update
    set nombre = excluded.nombre,
        email  = coalesce(excluded.email, clientes.email)
  returning id into v_cliente;

  select v.id into v_vehiculo from vehiculos v
  where v.cliente_id = v_cliente
    and ((v_placas is not null and v.placas = v_placas)
      or (v_placas is null and lower(v.marca) = lower(trim(p_marca))
          and lower(v.modelo) = lower(trim(p_modelo)) and v.anio is not distinct from p_anio::smallint))
  limit 1;

  if v_vehiculo is null then
    insert into vehiculos (taller_id, cliente_id, marca, modelo, anio, placas)
    values (p_taller_id, v_cliente, trim(p_marca), trim(p_modelo), p_anio, v_placas)
    returning id into v_vehiculo;
  end if;

  insert into citas (taller_id, cliente_id, vehiculo_id, servicio_id, inicio, estado, origen, notas)
  values (p_taller_id, v_cliente, v_vehiculo, p_servicio_id, p_inicio, 'confirmada', 'taller', nullif(trim(p_notas), ''))
  returning id into v_cita;
  return v_cita;
end;
$$;

-- Equipo -----------------------------------------------------------------------------
create or replace function equipo_taller(p_taller_id uuid)
returns table (auth_user_id uuid, nombre text, email text, rol rol_taller)
language plpgsql stable security definer set search_path = public as $$
begin
  if not es_miembro(p_taller_id) then raise exception 'SIN_PERMISO'; end if;
  return query
  select u.auth_user_id, coalesce(u.nombre, au.email)::text, au.email::text, u.rol
  from usuarios_taller u join auth.users au on au.id = u.auth_user_id
  where u.taller_id = p_taller_id
  order by u.rol, 2;
end;
$$;

create or replace function agregar_miembro(p_taller_id uuid, p_email text, p_rol rol_taller) returns void
language plpgsql volatile security definer set search_path = public as $$
declare v_user uuid; v_nombre text;
begin
  if not es_dueno(p_taller_id) then raise exception 'SIN_PERMISO'; end if;
  select id, coalesce(nullif(trim(raw_user_meta_data->>'nombre'), ''), email) into v_user, v_nombre
  from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then raise exception 'USUARIO_NO_REGISTRADO'; end if;

  insert into usuarios_taller (taller_id, auth_user_id, rol, nombre)
  values (p_taller_id, v_user, p_rol, v_nombre)
  on conflict (taller_id, auth_user_id) do update set rol = excluded.rol;
end;
$$;

create or replace function quitar_miembro(p_taller_id uuid, p_user uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not es_dueno(p_taller_id) then raise exception 'SIN_PERMISO'; end if;
  if (select rol from usuarios_taller where taller_id = p_taller_id and auth_user_id = p_user) = 'dueno'
     and (select count(*) from usuarios_taller where taller_id = p_taller_id and rol = 'dueno') = 1 then
    raise exception 'ULTIMO_DUENO';
  end if;
  delete from usuarios_taller where taller_id = p_taller_id and auth_user_id = p_user;
end;
$$;

-- Suscripción visible para el taller -------------------------------------------------
-- (la tabla ya es legible por los miembros; los planes son públicos)

-- Permisos -----------------------------------------------------------------------------
revoke execute on function nombre_usuario_actual() from public;
revoke execute on function slug_disponible(text) from public;
revoke execute on function mis_talleres() from public;
revoke execute on function reclamar_taller(text) from public;
revoke execute on function taller_publico(text) from public;
revoke execute on function crear_cita_taller(uuid, uuid, timestamptz, text, text, text, text, text, int, text, text) from public;
revoke execute on function equipo_taller(uuid) from public;
revoke execute on function agregar_miembro(uuid, text, rol_taller) from public;
revoke execute on function quitar_miembro(uuid, uuid) from public;
revoke execute on function confirmar_cita(uuid) from public;

grant execute on function slug_disponible(text) to authenticated;
grant execute on function mis_talleres() to authenticated;
grant execute on function reclamar_taller(text) to authenticated;
grant execute on function taller_publico(text) to anon, authenticated;
grant execute on function crear_cita_taller(uuid, uuid, timestamptz, text, text, text, text, text, int, text, text) to authenticated;
grant execute on function equipo_taller(uuid) to authenticated;
grant execute on function agregar_miembro(uuid, text, rol_taller) to authenticated;
grant execute on function quitar_miembro(uuid, uuid) to authenticated;
grant execute on function confirmar_cita(uuid) to authenticated;
grant execute on function crear_taller(text, text) to authenticated;
-- MYRAC APPOINTMENTS — Suscripciones de talleres con Mercado Pago
--   * Precios de los planes (decisión de Oscar, 28-nov-2026): Citas $299, Citas + operación $599 MXN/mes.
--   * La suscripción guarda el id de Mercado Pago (preapproval) y su estado.
--   * Historial de cobros recurrentes.
-- Las escrituras las hace solo el servidor (llave secreta); los miembros del taller solo leen.

update planes set precio_mensual = 299, moneda = 'MXN' where id = 'basico';
update planes set precio_mensual = 599, moneda = 'MXN' where id = 'pro';

alter table suscripciones add column if not exists mp_preapproval_id text unique;
alter table suscripciones add column if not exists mp_estado text;            -- pending / authorized / paused / cancelled
alter table suscripciones add column if not exists mp_plan_pendiente text references planes(id);
alter table suscripciones add column if not exists actualizado_en timestamptz not null default now();

create table if not exists pagos_suscripcion (
  id          text primary key,                 -- id del cobro autorizado en Mercado Pago
  taller_id   uuid not null references talleres(id) on delete cascade,
  monto       numeric(10,2),
  moneda      text,
  estado      text,                             -- approved, rejected, ...
  fecha       timestamptz,
  creado_en   timestamptz not null default now()
);
create index if not exists pagos_suscripcion_taller on pagos_suscripcion (taller_id, fecha desc);

alter table pagos_suscripcion enable row level security;
create policy pagos_miembros_ven on pagos_suscripcion for select using (es_miembro(taller_id));
-- MYRAC APPOINTMENTS — Plan Plus (mensual / anual), precio fundador y avisos al cliente
-- Decisiones de Oscar (28-nov-2026):
--   * Un solo plan por ahora: Plus $299/mes o $2,990/año (2 meses gratis). Pro se oculta.
--   * Precio fundador para los primeros 15 talleres que se suscriban: conservan su precio para siempre.

-- Planes ------------------------------------------------------------------------------
alter table planes add column if not exists frecuencia_meses int not null default 1 check (frecuencia_meses in (1, 12));

update planes set nombre = 'Plus', precio_mensual = 299, moneda = 'MXN', frecuencia_meses = 1, activo = true where id = 'basico';
update planes set activo = false where id = 'pro';
insert into planes (id, nombre, precio_mensual, moneda, frecuencia_meses, activo)
values ('plus_anual', 'Plus anual', 2990, 'MXN', 12, true)
on conflict (id) do update set nombre = excluded.nombre, precio_mensual = excluded.precio_mensual,
  frecuencia_meses = excluded.frecuencia_meses, activo = true;

comment on column planes.precio_mensual is 'Precio de cada cobro (mensual o anual según frecuencia_meses).';

-- Precio fundador ---------------------------------------------------------------------
alter table suscripciones add column if not exists fundador boolean not null default false;
-- Cambio de plan: la suscripción nueva queda aquí hasta que Mercado Pago la autoriza.
alter table suscripciones add column if not exists mp_preapproval_nuevo text;

create or replace function lugares_fundador() returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, 15 - (select count(*) from suscripciones where fundador))::int;
$$;
revoke execute on function lugares_fundador() from public;
grant execute on function lugares_fundador() to anon, authenticated;

-- Avisos al cliente (correo) ----------------------------------------------------------
-- Guarda el último estado/horario avisado para no repetir correos.
alter table citas add column if not exists aviso_estado estado_cita;
alter table citas add column if not exists aviso_inicio timestamptz;
-- MYRAC APPOINTMENTS — Logo de cada taller (pedido por Oscar, 28-nov-2026)
-- Se guarda en Supabase Storage (bucket público "logos", carpeta = id del taller).
-- Solo el dueño del taller puede subir, reemplazar o borrar su logo.

alter table talleres add column if not exists logo_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ¿El usuario es dueño del taller cuya carpeta es esta? (tolera nombres que no son uuid)
create or replace function es_dueno_carpeta(p_carpeta text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_carpeta ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and es_dueno(p_carpeta::uuid);
$$;

drop policy if exists logos_dueno_sube on storage.objects;
drop policy if exists logos_dueno_actualiza on storage.objects;
drop policy if exists logos_dueno_borra on storage.objects;
create policy logos_dueno_sube on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and es_dueno_carpeta((storage.foldername(name))[1]));
create policy logos_dueno_actualiza on storage.objects for update to authenticated
  using (bucket_id = 'logos' and es_dueno_carpeta((storage.foldername(name))[1]));
create policy logos_dueno_borra on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and es_dueno_carpeta((storage.foldername(name))[1]));

-- Datos públicos y selector de talleres con el logo -------------------------------------
drop function if exists taller_publico(text);
create function taller_publico(p_slug text)
returns table (
  id uuid, nombre text, slug text, telefono text, direccion text, descripcion text,
  color_marca text, logo_url text, zona_horaria text, intervalo_min int, dias_anticipacion_max int,
  confirmacion_automatica boolean, acepta_citas boolean
)
language sql stable security definer set search_path = public as $$
  select t.id, t.nombre, t.slug, t.telefono, t.direccion, t.descripcion,
         t.color_marca, t.logo_url, t.zona_horaria, t.intervalo_min, t.dias_anticipacion_max,
         t.confirmacion_automatica,
         exists (select 1 from suscripciones su where su.taller_id = t.id
                 and su.estado in ('prueba', 'activa')
                 and (su.vence_en is null or su.vence_en > now()))
  from talleres t where t.slug = lower(p_slug);
$$;
revoke execute on function taller_publico(text) from public;
grant execute on function taller_publico(text) to anon, authenticated;

drop function if exists mis_talleres();
create function mis_talleres()
returns table (taller_id uuid, nombre text, slug text, rol rol_taller, color_marca text, logo_url text, zona_horaria text)
language sql stable security definer set search_path = public as $$
  select t.id, t.nombre, t.slug, u.rol, t.color_marca, t.logo_url, t.zona_horaria
  from usuarios_taller u join talleres t on t.id = u.taller_id
  where u.auth_user_id = auth.uid()
  order by t.nombre;
$$;
revoke execute on function mis_talleres() from public;
grant execute on function mis_talleres() to authenticated;
-- MYRAC APPOINTMENTS — Súper admin de la plataforma (pedido por Oscar, 28-nov-2026)
-- Los administradores usan su propia cuenta; no hay usuarios ni contraseñas aparte.
-- Todo el acceso de administración pasa por el servidor (llave secreta) y queda en una bitácora.

create table if not exists plataforma_admins (
  auth_user_id  uuid primary key references auth.users(id) on delete cascade,
  creado_en     timestamptz not null default now()
);
alter table plataforma_admins enable row level security; -- sin políticas: solo el servidor

create table if not exists admin_bitacora (
  id         bigserial primary key,
  admin_id   uuid references auth.users(id) on delete set null,
  accion     text not null,
  taller_id  uuid references talleres(id) on delete set null,
  detalle    jsonb,
  creado_en  timestamptz not null default now()
);
alter table admin_bitacora enable row level security; -- sin políticas: solo el servidor

-- ¿La cuenta actual es admin de la plataforma? (para mostrar el acceso en el panel)
create or replace function soy_admin_plataforma() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from plataforma_admins where auth_user_id = auth.uid());
$$;
revoke execute on function soy_admin_plataforma() from public;
grant execute on function soy_admin_plataforma() to authenticated;

-- Vista completa de talleres para el admin (solo el servidor puede llamarla)
create or replace function admin_talleres()
returns table (
  id uuid, nombre text, slug text, logo_url text, color_marca text, telefono text, creado_en timestamptz,
  estado text, plan_id text, vence_en timestamptz, mp_estado text, fundador boolean,
  duenos text, miembros int, citas_30d int, citas_total int, ultima_cita timestamptz
)
language sql stable security definer set search_path = public as $$
  select t.id, t.nombre, t.slug, t.logo_url, t.color_marca, t.telefono, t.creado_en,
         s.estado::text, s.plan_id, s.vence_en, s.mp_estado, coalesce(s.fundador, false),
         (select string_agg(au.email, ', ' order by au.email)
            from usuarios_taller u join auth.users au on au.id = u.auth_user_id
           where u.taller_id = t.id and u.rol = 'dueno'),
         (select count(*) from usuarios_taller u where u.taller_id = t.id)::int,
         (select count(*) from citas c where c.taller_id = t.id and c.creado_en > now() - interval '30 days')::int,
         (select count(*) from citas c where c.taller_id = t.id)::int,
         (select max(c.creado_en) from citas c where c.taller_id = t.id)
  from talleres t left join suscripciones s on s.taller_id = t.id
  order by t.creado_en desc;
$$;

create or replace function admin_lista_admins()
returns table (auth_user_id uuid, email text, nombre text, creado_en timestamptz)
language sql stable security definer set search_path = public as $$
  select a.auth_user_id, au.email::text, coalesce(au.raw_user_meta_data->>'nombre', au.email)::text, a.creado_en
  from plataforma_admins a join auth.users au on au.id = a.auth_user_id
  order by a.creado_en;
$$;

create or replace function admin_buscar_usuario(p_email text) returns uuid
language sql stable security definer set search_path = public as $$
  select id from auth.users where lower(email) = lower(trim(p_email));
$$;

revoke execute on function admin_talleres() from public, anon, authenticated;
revoke execute on function admin_lista_admins() from public, anon, authenticated;
revoke execute on function admin_buscar_usuario(text) from public, anon, authenticated;
grant execute on function admin_talleres() to service_role;
grant execute on function admin_lista_admins() to service_role;
grant execute on function admin_buscar_usuario(text) to service_role;
grant execute on function aplicar_plantilla_servicios(uuid) to service_role;

-- Primer admin: la cuenta de Oscar (dueña de Os AutoTech).
insert into plataforma_admins (auth_user_id)
select u.auth_user_id from usuarios_taller u join talleres t on t.id = u.taller_id
where t.slug = 'os-autotech' and u.rol = 'dueno'
on conflict do nothing;
-- MYRAC APPOINTMENTS — Endurecimiento de seguridad (auditoría del 28-nov-2026)
--
-- Hallazgos que corrige:
--   1. Supabase da permiso de ejecutar TODAS las funciones a "anon" (visitantes sin sesión)
--      aunque las migraciones hicieran "revoke ... from public". Casi todas validan permisos
--      por dentro, pero aplicar_plantilla_servicios no: cualquiera podía meter el catálogo
--      de servicios en cualquier taller. Ahora anon solo ejecuta lo que la página pública usa.
--   2. Cualquiera podía llenar la agenda de un taller con citas falsas (bots). Ahora hay
--      límites: máximo 3 citas activas por cliente y 30 citas web por hora por taller.
--   3. El bucket de logos aceptaba cualquier tipo de archivo y tamaño. Ahora solo imágenes ≤ 1 MB.
--   4. La revisión diaria no tenía freno. Se agrega un registro para limitar su frecuencia.

-- 1) Permisos de funciones ---------------------------------------------------------------
-- Las funciones nuevas ya no serán ejecutables por visitantes salvo que se otorgue explícitamente.
alter default privileges in schema public revoke execute on functions from anon;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as firma
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname not in (
         -- Lo que usa la página pública de citas (sin sesión)
         'taller_publico', 'horarios_disponibles', 'crear_cita_publica', 'cita_por_token',
         'cancelar_cita_publica', 'reprogramar_cita_publica', 'lugares_fundador',
         -- Ayudantes de las políticas RLS (solo responden sobre quien llama)
         'es_miembro', 'es_dueno', 'es_dueno_carpeta', 'solo_digitos', 'hoy_taller'
       )
       and p.prokind = 'f'
  loop
    execute format('revoke execute on function %s from anon', f.firma);
  end loop;
end $$;

-- Solo el sistema (crear_taller por dentro y el admin con la llave secreta) aplica la plantilla.
revoke execute on function aplicar_plantilla_servicios(uuid) from public, anon, authenticated;
grant execute on function aplicar_plantilla_servicios(uuid) to service_role;

-- 2) Freno anti-spam para citas desde la página pública -------------------------------------
create or replace function limitar_citas_web() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.origen <> 'web' then return new; end if;
  if (select count(*) from citas
       where taller_id = new.taller_id and cliente_id = new.cliente_id
         and estado in ('pendiente', 'confirmada') and inicio > now()) >= 3 then
    raise exception 'LIMITE_CITAS_CLIENTE';
  end if;
  if (select count(*) from citas
       where taller_id = new.taller_id and origen = 'web'
         and creado_en > now() - interval '1 hour') >= 30 then
    raise exception 'LIMITE_CITAS_TALLER';
  end if;
  return new;
end;
$$;
revoke execute on function limitar_citas_web() from public, anon, authenticated;

drop trigger if exists citas_limite_web on citas;
create trigger citas_limite_web before insert on citas
  for each row execute function limitar_citas_web();

-- 3) Logos: solo imágenes y máximo 1 MB ----------------------------------------------------
update storage.buckets
   set file_size_limit = 1048576,
       allowed_mime_types = array['image/webp', 'image/png', 'image/jpeg']
 where id = 'logos';

-- 4) Registro de tareas programadas (frena ejecuciones repetidas de la revisión diaria) -----
create table if not exists tareas_programadas (
  nombre   text primary key,
  ultima   timestamptz not null
);
alter table tareas_programadas enable row level security; -- sin políticas: solo el servidor
-- MYRAC APPOINTMENTS — Reserva las direcciones /privacidad y /manual para la app.
alter table talleres drop constraint if exists talleres_slug_no_reservado;
alter table talleres add constraint talleres_slug_no_reservado check (slug not in (
  'panel', 'entrar', 'registro', 'alta', 'cita', 'api', 'admin', 'app', 'login', 'salir',
  'auth', 'precios', 'ayuda', 'soporte', 'manifest', 'icon', 'favicon', 'robots', 'sitemap',
  'privacidad', 'manual', 'terminos'
));

create or replace function slug_disponible(p_slug text) returns boolean
language sql stable security definer set search_path = public as $$
  select lower(trim(p_slug)) ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     and lower(trim(p_slug)) not in ('panel','entrar','registro','alta','cita','api','admin','app','login','salir',
                                     'auth','precios','ayuda','soporte','manifest','icon','favicon','robots','sitemap',
                                     'privacidad','manual','terminos')
     and not exists (select 1 from talleres where slug = lower(trim(p_slug)));
$$;
-- MYRAC APPOINTMENTS — Reserva /nueva-contrasena (pantalla para cambiar la contraseña olvidada).
alter table talleres drop constraint if exists talleres_slug_no_reservado;
alter table talleres add constraint talleres_slug_no_reservado check (slug not in (
  'panel', 'entrar', 'registro', 'alta', 'cita', 'api', 'admin', 'app', 'login', 'salir',
  'auth', 'precios', 'ayuda', 'soporte', 'manifest', 'icon', 'favicon', 'robots', 'sitemap',
  'privacidad', 'manual', 'terminos', 'nueva-contrasena'
));

create or replace function slug_disponible(p_slug text) returns boolean
language sql stable security definer set search_path = public as $$
  select lower(trim(p_slug)) ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     and lower(trim(p_slug)) not in ('panel','entrar','registro','alta','cita','api','admin','app','login','salir',
                                     'auth','precios','ayuda','soporte','manifest','icon','favicon','robots','sitemap',
                                     'privacidad','manual','terminos','nueva-contrasena')
     and not exists (select 1 from talleres where slug = lower(trim(p_slug)));
$$;
-- MYRAC APPOINTMENTS — Precio fundador: de 15 a 10 lugares (decisión de Oscar, 29-nov-2026).
-- Debe coincidir con LUGARES_FUNDADOR en src/lib/fundador.ts.
create or replace function lugares_fundador() returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, 10 - (select count(*) from suscripciones where fundador))::int;
$$;
-- MYRAC APPOINTMENTS — Códigos de invitación creados por el dueño del taller (1-dic-2026).
--
-- Antes solo el admin de la plataforma podía crear códigos de acceso. Ahora el dueño puede invitar
-- a su equipo desde "Equipo": crea un código con un rol, lo manda por WhatsApp y la persona lo
-- escribe en "Tengo un código de acceso". Los códigos de equipo son de un solo uso y caducan en 7 días.

alter table codigos_alta add column if not exists expira_en timestamptz;
alter table codigos_alta add column if not exists creado_por uuid references auth.users(id) on delete set null;

-- Reclamar respeta la caducidad (los códigos del admin no caducan: expira_en = null).
create or replace function reclamar_taller(p_codigo text) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare c codigos_alta;
begin
  if auth.uid() is null then raise exception 'SIN_SESION'; end if;
  select * into c from codigos_alta
  where codigo = upper(trim(p_codigo)) and usado_en is null
    and (expira_en is null or expira_en > now())
  for update;
  if not found then raise exception 'CODIGO_INVALIDO'; end if;

  insert into usuarios_taller (taller_id, auth_user_id, rol, nombre)
  values (c.taller_id, auth.uid(), c.rol, nombre_usuario_actual())
  on conflict (taller_id, auth_user_id) do update set rol = excluded.rol;

  update codigos_alta set usado_en = now(), usado_por = auth.uid() where codigo = c.codigo;
  return c.taller_id;
end;
$$;

create or replace function crear_codigo_equipo(p_taller_id uuid, p_rol rol_taller) returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  azar bytea;
  prefijo text;
  v_codigo text;
  i int;
begin
  if not es_dueno(p_taller_id) then raise exception 'SIN_PERMISO'; end if;
  if (select count(*) from codigos_alta
       where taller_id = p_taller_id and usado_en is null and expira_en > now()) >= 20 then
    raise exception 'DEMASIADOS_CODIGOS';
  end if;

  select coalesce(nullif(left(regexp_replace(upper(translate(nombre, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')), '[^A-Z0-9]', '', 'g'), 6), ''), 'TALLER')
    into prefijo from talleres where id = p_taller_id;

  loop
    azar := uuid_send(gen_random_uuid());
    v_codigo := prefijo || '-';
    for i in 0 .. 7 loop
      if i = 4 then v_codigo := v_codigo || '-'; end if;
      v_codigo := v_codigo || substr(letras, (get_byte(azar, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from codigos_alta where codigo = v_codigo);
  end loop;

  insert into codigos_alta (codigo, taller_id, rol, expira_en, creado_por)
  values (v_codigo, p_taller_id, p_rol, now() + interval '7 days', auth.uid());
  return v_codigo;
end;
$$;

create or replace function codigos_equipo(p_taller_id uuid)
returns table (codigo text, rol rol_taller, creado_en timestamptz, expira_en timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not es_dueno(p_taller_id) then raise exception 'SIN_PERMISO'; end if;
  return query
    select c.codigo, c.rol, c.creado_en, c.expira_en from codigos_alta c
    where c.taller_id = p_taller_id and c.usado_en is null and c.expira_en > now()
    order by c.creado_en desc;
end;
$$;

create or replace function cancelar_codigo_equipo(p_taller_id uuid, p_codigo text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not es_dueno(p_taller_id) then raise exception 'SIN_PERMISO'; end if;
  delete from codigos_alta where taller_id = p_taller_id and codigo = p_codigo and usado_en is null;
end;
$$;

revoke execute on function crear_codigo_equipo(uuid, rol_taller) from public, anon;
revoke execute on function codigos_equipo(uuid) from public, anon;
revoke execute on function cancelar_codigo_equipo(uuid, text) from public, anon;
grant execute on function crear_codigo_equipo(uuid, rol_taller) to authenticated;
grant execute on function codigos_equipo(uuid) to authenticated;
grant execute on function cancelar_codigo_equipo(uuid, text) to authenticated;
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
-- MYRAC APPOINTMENTS — Si alguien deja de pertenecer a un taller, deja de recibir sus notificaciones (1-dic-2026).
-- Las suscripciones del navegador sobreviven al cierre de sesión (a propósito: el taller sigue enterándose
-- de citas nuevas), así que al quitar a una persona del equipo hay que borrar las suyas de ese taller.

create or replace function borrar_avisos_al_salir() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from avisos_push where auth_user_id = old.auth_user_id and taller_id = old.taller_id;
  return old;
end $$;
revoke execute on function borrar_avisos_al_salir() from public, anon, authenticated;

drop trigger if exists usuarios_taller_borrar_avisos on usuarios_taller;
create trigger usuarios_taller_borrar_avisos after delete on usuarios_taller
  for each row execute function borrar_avisos_al_salir();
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

  insert into suscripciones (taller_id, estado, vence_en) values (v_id, 'prueba', now() + interval '30 days');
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
-- CITTO DENTAL — Precio general de Citto (2-dic-2026, decisión de Oscar)
-- Plus $449/mes o $4,490/año en todas las versiones de Citto (antes $299 / $2,990).
-- El precio fundador no cambia de regla: los primeros 10 consultorios congelan el precio con el que se suscriben.
-- Aplicar en la base citto-dental al publicar la página de inicio con el precio nuevo (PR de Citto Auto / precios).

update planes set precio_mensual = 449 where id = 'basico';
update planes set precio_mensual = 4490 where id = 'plus_anual';
-- CITTO DENTAL — Datos iniciales: planes y una clínica de EJEMPLO para demostraciones.
-- Se ejecuta una vez, después del módulo dental. Los datos de la clínica real se cargan después.

insert into planes (id, nombre, precio_mensual) values
  ('basico', 'Citas', 0),
  ('pro',    'Citas + operación', 0)
on conflict (id) do nothing;
update planes set nombre = 'Plus', precio_mensual = 449, moneda = 'MXN', frecuencia_meses = 1, activo = true where id = 'basico';
update planes set activo = false where id = 'pro';
insert into planes (id, nombre, precio_mensual, moneda, frecuencia_meses, activo)
values ('plus_anual', 'Plus anual', 4490, 'MXN', 12, true)
on conflict (id) do nothing;

do $$
declare
  v_id uuid;
  v_ana uuid;
  v_luis uuid;
  v_sofia uuid;
begin
  insert into talleres (nombre, slug, zona_horaria, bahias_total, intervalo_min, cupo_por_bloque,
                        confirmacion_automatica, color_marca, descripcion)
  values ('Clínica Dental Ejemplo', 'demo-dental', 'America/Mexico_City', 3, 30, 1, false, '#1D5C68',
          'Clínica de demostración de Citto Dental. Los datos son de ejemplo.')
  on conflict (slug) do nothing
  returning id into v_id;

  if v_id is null then return; end if;  -- ya existía

  insert into horario_taller (taller_id, dia_semana, abre, cierra) values
    (v_id, 1, '09:00', '19:00'), (v_id, 2, '09:00', '19:00'), (v_id, 3, '09:00', '19:00'),
    (v_id, 4, '09:00', '19:00'), (v_id, 5, '09:00', '19:00'), (v_id, 6, '09:00', '14:00');

  perform aplicar_plantilla_servicios(v_id);

  -- El título (Dr. / Dra.) se captura explícitamente para cada profesional.
  insert into profesionales (taller_id, titulo, nombre, especialidad, color, orden)
  values (v_id, 'Dra.', 'Ana Torres', 'Ortodoncia', '#1D5C68', 1) returning id into v_ana;
  insert into profesionales (taller_id, titulo, nombre, especialidad, color, orden)
  values (v_id, 'Dr.', 'Luis Méndez', 'Endodoncia', '#A27B4F', 2) returning id into v_luis;
  insert into profesionales (taller_id, titulo, nombre, especialidad, color, orden)
  values (v_id, 'Dra.', 'Sofía Ramírez', 'Odontología general y odontopediatría', '#6B655C', 3) returning id into v_sofia;

  -- Especialidades: estos servicios solo los atiende quien corresponde; el resto, cualquiera.
  insert into profesional_servicios (profesional_id, servicio_id)
  select v_ana, s.id from servicios s join categorias_servicio c on c.id = s.categoria_id
  where s.taller_id = v_id and c.nombre = 'Ortodoncia';
  insert into profesional_servicios (profesional_id, servicio_id)
  select v_luis, s.id from servicios s join categorias_servicio c on c.id = s.categoria_id
  where s.taller_id = v_id and c.nombre = 'Endodoncia';
  insert into profesional_servicios (profesional_id, servicio_id)
  select v_sofia, s.id from servicios s join categorias_servicio c on c.id = s.categoria_id
  where s.taller_id = v_id and c.nombre = 'Odontopediatría';

  insert into suscripciones (taller_id, plan_id, estado) values (v_id, 'basico', 'activa');
end $$;
