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
