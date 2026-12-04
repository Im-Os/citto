-- Citto — Cuenta vencida en SOLO LECTURA y suspensión por OsCore (decisión de Oscar, 3-dic-2026: opción B).
-- Aplica a todas las bases (talleres y dental). Es idempotente.
--
-- 1. Suspensión por OsCore: columna aparte del estado de pago, para que Mercado Pago no la "reactive" sola.
-- 2. negocio_vigente(): una sola definición de "puede operar".
-- 3. Las funciones que ofrecen horarios / reciben citas en línea también respetan la suspensión.
-- 4. Solo lectura: un trigger impide crear, cambiar o borrar datos del negocio desde la app (usuarios y visitantes)
--    cuando no está vigente. Excepciones: cancelar una cita (el cliente o paciente siempre puede cancelar) y
--    el servidor / admin (service_role), que sí puede operar. Se pueden seguir consultando todos los datos.

-- 1 ---------------------------------------------------------------------------
alter table suscripciones add column if not exists suspendida boolean not null default false;
alter table suscripciones add column if not exists suspendida_motivo text;
alter table suscripciones add column if not exists suspendida_en timestamptz;

-- 2 ---------------------------------------------------------------------------
create or replace function negocio_vigente(p_taller_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from suscripciones su
    where su.taller_id = p_taller_id
      and not su.suspendida
      and su.estado in ('prueba', 'activa')
      and (su.vence_en is null or su.vence_en > now())
  );
$$;
revoke execute on function negocio_vigente(uuid) from public;
grant execute on function negocio_vigente(uuid) to anon, authenticated, service_role;

-- 3 ---------------------------------------------------------------------------
-- Reescribe en su lugar las funciones vigentes de cada base que revisan la vigencia (horarios_disponibles,
-- taller_publico / consultorio_publico…), agregando "y no está suspendida". No copia sus cuerpos.
do $$
declare
  r record;
  viejo constant text := 'and (su.vence_en is null or su.vence_en > now())';
  nuevo constant text := 'and (su.vence_en is null or su.vence_en > now()) and not su.suspendida';
begin
  for r in
    select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
      and position(viejo in pg_get_functiondef(p.oid)) > 0
      and position(nuevo in pg_get_functiondef(p.oid)) = 0
  loop
    execute replace(pg_get_functiondef(r.oid), viejo, nuevo);
  end loop;
end $$;

-- 4 ---------------------------------------------------------------------------
create or replace function exigir_negocio_vigente() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_taller uuid;
  v_rol text := coalesce(current_setting('request.jwt.claim.role', true), (current_setting('request.jwt.claims', true)::jsonb ->> 'role'));
begin
  -- Solo se limita a la app (usuarios con sesión y visitantes). El servidor, el admin y el SQL del panel de Supabase operan siempre.
  if v_rol is null or v_rol not in ('authenticated', 'anon') then
    return coalesce(new, old);
  end if;

  if tg_table_name = 'talleres' then
    v_taller := coalesce(new.id, old.id);
  else
    v_taller := coalesce(to_jsonb(new) ->> 'taller_id', to_jsonb(old) ->> 'taller_id')::uuid;
  end if;

  -- Negocio recién creado (aún sin suscripción): se deja configurar.
  if v_taller is null or not exists (select 1 from suscripciones where taller_id = v_taller) then
    return coalesce(new, old);
  end if;

  -- Cancelar una cita siempre se permite.
  if tg_table_name = 'citas' and tg_op = 'UPDATE' and (to_jsonb(new) ->> 'estado') = 'cancelada' then
    return new;
  end if;

  if not negocio_vigente(v_taller) then
    raise exception 'SUSCRIPCION_VENCIDA' using hint = 'El negocio no tiene una suscripción vigente: el panel está en solo lectura.';
  end if;
  return coalesce(new, old);
end;
$$;

do $$
declare
  t text;
begin
  -- Tablas con taller_id que existan en esta base.
  foreach t in array array['citas', 'estancias', 'clientes', 'vehiculos', 'servicios', 'categorias_servicio',
                           'bloqueos', 'horario_taller', 'profesionales', 'profesional_servicios', 'codigos_alta']
  loop
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = t and column_name = 'taller_id') then
      execute format('drop trigger if exists solo_lectura_si_vencido on %I', t);
      execute format('create trigger solo_lectura_si_vencido before insert or update or delete on %I
                      for each row execute function exigir_negocio_vigente()', t);
    end if;
  end loop;
  -- Datos del negocio (nombre, logo, capacidad…): solo cambios.
  drop trigger if exists solo_lectura_si_vencido on talleres;
  create trigger solo_lectura_si_vencido before update on talleres
    for each row execute function exigir_negocio_vigente();
end $$;
