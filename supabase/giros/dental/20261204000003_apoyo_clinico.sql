-- CITTO DENTAL — Herramientas de apoyo clínico (4-dic-2026)
--
-- Odontograma (notación FDI), plan de tratamiento, notas clínicas por cita, alertas del paciente y
-- recordatorio de limpieza. Son HERRAMIENTAS DE APOYO: no sustituyen el expediente clínico de la
-- NOM-004-SSA3-2012, que el consultorio sigue llevando por su cuenta.
--
-- Acceso: solo el personal clínico del consultorio (rol 'dueno' o 'mecanico' = dentista).
-- Recepción no ve ni edita nada de esto (son datos de salud).
-- Se aplica solo en la base de Citto Dental, después de 20261202000002_precio_449.sql y de las
-- migraciones del núcleo hasta 20261203000021.

create or replace function es_clinico(p_taller uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from usuarios_taller
                 where taller_id = p_taller and auth_user_id = auth.uid() and rol in ('dueno', 'mecanico'));
$$;
revoke execute on function es_clinico(uuid) from public, anon;
grant execute on function es_clinico(uuid) to authenticated;

-- Ficha clínica de apoyo: una por paciente -------------------------------------------------------
create table if not exists pacientes_clinico (
  cliente_id          uuid primary key references clientes(id) on delete cascade,
  taller_id           uuid not null references talleres(id) on delete cascade,
  alertas             text check (alertas is null or length(alertas) <= 500),
  proxima_limpieza    date,
  limpieza_avisada_para date,
  actualizado_en      timestamptz not null default now(),
  actualizado_por     uuid default auth.uid()
);
create index if not exists pacientes_clinico_limpieza on pacientes_clinico (taller_id, proxima_limpieza);

-- Odontograma: cada registro es un hallazgo fechado; el estado actual de un diente es su registro más reciente.
create table if not exists odontograma (
  id          uuid primary key default gen_random_uuid(),
  taller_id   uuid not null references talleres(id) on delete cascade,
  cliente_id  uuid not null references clientes(id) on delete cascade,
  diente      smallint not null check (
                (diente between 11 and 18) or (diente between 21 and 28) or (diente between 31 and 38) or (diente between 41 and 48)
             or (diente between 51 and 55) or (diente between 61 and 65) or (diente between 71 and 75) or (diente between 81 and 85)),
  condicion   text not null check (condicion in (
                'sano', 'caries', 'obturado', 'sellador', 'endodoncia', 'corona', 'fractura',
                'extraccion_indicada', 'ausente', 'implante', 'protesis')),
  caras       text[] not null default '{}' check (caras <@ array['O', 'M', 'D', 'V', 'L']::text[]),
  nota        text check (nota is null or length(nota) <= 300),
  cita_id     uuid references citas(id) on delete set null,
  creado_por  uuid default auth.uid(),
  creado_en   timestamptz not null default now()
);
create index if not exists odontograma_paciente on odontograma (cliente_id, diente, creado_en desc);

-- Plan de tratamiento --------------------------------------------------------------------------
create table if not exists tratamientos_plan (
  id           uuid primary key default gen_random_uuid(),
  taller_id    uuid not null references talleres(id) on delete cascade,
  cliente_id   uuid not null references clientes(id) on delete cascade,
  diente       smallint check (diente is null or diente between 11 and 85),
  tratamiento  text not null check (length(trim(tratamiento)) between 2 and 120),
  estado       text not null default 'planeado' check (estado in ('planeado', 'en_proceso', 'hecho', 'cancelado')),
  costo        numeric(10, 2) check (costo is null or costo >= 0),
  nota         text check (nota is null or length(nota) <= 300),
  orden        int not null default 0,
  creado_en    timestamptz not null default now(),
  hecho_en     timestamptz
);
create index if not exists tratamientos_plan_paciente on tratamientos_plan (cliente_id, orden, creado_en);

-- Notas clínicas por cita ------------------------------------------------------------------------
create table if not exists notas_clinicas (
  id          uuid primary key default gen_random_uuid(),
  taller_id   uuid not null references talleres(id) on delete cascade,
  cliente_id  uuid not null references clientes(id) on delete cascade,
  cita_id     uuid references citas(id) on delete set null,
  texto       text not null check (length(trim(texto)) between 1 and 2000),
  autor       uuid default auth.uid(),
  autor_nombre text,
  creado_en   timestamptz not null default now()
);
create index if not exists notas_clinicas_paciente on notas_clinicas (cliente_id, creado_en desc);

-- El paciente, la cita y el registro deben ser del mismo consultorio.
create or replace function validar_registro_clinico() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_cita uuid;
begin
  if not exists (select 1 from clientes where id = new.cliente_id and taller_id = new.taller_id) then
    raise exception 'PACIENTE_INVALIDO';
  end if;
  v_cita := (to_jsonb(new) ->> 'cita_id')::uuid;
  if v_cita is not null
     and not exists (select 1 from citas where id = v_cita and taller_id = new.taller_id and cliente_id = new.cliente_id) then
    raise exception 'CITA_INVALIDA';
  end if;
  return new;
end;
$$;
revoke execute on function validar_registro_clinico() from public, anon, authenticated;

drop trigger if exists registro_clinico_valido on pacientes_clinico;
create trigger registro_clinico_valido before insert or update on pacientes_clinico
  for each row execute function validar_registro_clinico();
drop trigger if exists registro_clinico_valido on odontograma;
create trigger registro_clinico_valido before insert or update on odontograma
  for each row execute function validar_registro_clinico();
drop trigger if exists registro_clinico_valido on tratamientos_plan;
create trigger registro_clinico_valido before insert or update on tratamientos_plan
  for each row execute function validar_registro_clinico();
drop trigger if exists registro_clinico_valido on notas_clinicas;
create trigger registro_clinico_valido before insert or update on notas_clinicas
  for each row execute function validar_registro_clinico();

-- Cuenta vencida o suspendida: solo lectura (misma regla que el resto del panel).
drop trigger if exists solo_lectura_si_vencido on pacientes_clinico;
create trigger solo_lectura_si_vencido before insert or update or delete on pacientes_clinico
  for each row execute function exigir_negocio_vigente();
drop trigger if exists solo_lectura_si_vencido on odontograma;
create trigger solo_lectura_si_vencido before insert or update or delete on odontograma
  for each row execute function exigir_negocio_vigente();
drop trigger if exists solo_lectura_si_vencido on tratamientos_plan;
create trigger solo_lectura_si_vencido before insert or update or delete on tratamientos_plan
  for each row execute function exigir_negocio_vigente();
drop trigger if exists solo_lectura_si_vencido on notas_clinicas;
create trigger solo_lectura_si_vencido before insert or update or delete on notas_clinicas
  for each row execute function exigir_negocio_vigente();

-- Seguridad: solo personal clínico del consultorio ------------------------------------------------
alter table pacientes_clinico enable row level security;
alter table odontograma       enable row level security;
alter table tratamientos_plan enable row level security;
alter table notas_clinicas    enable row level security;

drop policy if exists clinico_ficha on pacientes_clinico;
create policy clinico_ficha on pacientes_clinico for all to authenticated
  using (es_clinico(taller_id)) with check (es_clinico(taller_id));

-- El odontograma es un historial: se agrega y se consulta; borrar solo para corregir un error propio del día.
drop policy if exists clinico_odontograma_ve on odontograma;
create policy clinico_odontograma_ve on odontograma for select to authenticated using (es_clinico(taller_id));
drop policy if exists clinico_odontograma_agrega on odontograma;
create policy clinico_odontograma_agrega on odontograma for insert to authenticated
  with check (es_clinico(taller_id) and creado_por = auth.uid());
drop policy if exists clinico_odontograma_corrige on odontograma;
create policy clinico_odontograma_corrige on odontograma for delete to authenticated
  using (es_clinico(taller_id) and creado_por = auth.uid() and creado_en > now() - interval '24 hours');

drop policy if exists clinico_plan on tratamientos_plan;
create policy clinico_plan on tratamientos_plan for all to authenticated
  using (es_clinico(taller_id)) with check (es_clinico(taller_id));

drop policy if exists clinico_notas_ve on notas_clinicas;
create policy clinico_notas_ve on notas_clinicas for select to authenticated using (es_clinico(taller_id));
drop policy if exists clinico_notas_agrega on notas_clinicas;
create policy clinico_notas_agrega on notas_clinicas for insert to authenticated
  with check (es_clinico(taller_id) and autor = auth.uid());
-- Una nota solo la corrige o borra su autor, el mismo día.
drop policy if exists clinico_notas_corrige on notas_clinicas;
create policy clinico_notas_corrige on notas_clinicas for update to authenticated
  using (es_clinico(taller_id) and autor = auth.uid() and creado_en > now() - interval '24 hours')
  with check (es_clinico(taller_id) and autor = auth.uid());
drop policy if exists clinico_notas_borra on notas_clinicas;
create policy clinico_notas_borra on notas_clinicas for delete to authenticated
  using (es_clinico(taller_id) and autor = auth.uid() and creado_en > now() - interval '24 hours');

revoke all on pacientes_clinico, odontograma, tratamientos_plan, notas_clinicas from anon;
