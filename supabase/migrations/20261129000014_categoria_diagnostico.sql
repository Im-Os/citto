-- MYRAC APPOINTMENTS — Categoría "Diagnóstico" en el catálogo predefinido (pedido de Oscar, 29-nov-2026).
--
-- 1) La plantilla para talleres nuevos agrega la categoría "Diagnóstico" al inicio (orden 0) y
--    concentra ahí los diagnósticos que antes estaban repartidos (escáner, motor, suspensión).
-- 2) A los talleres que ya existen se les agrega la categoría con sus servicios, se mueven ahí los
--    tres diagnósticos que ya tenían (solo si siguen con el nombre original) y no se toca nada más:
--    no se reactivan ni se recrean servicios que el taller haya apagado, borrado o renombrado.

create or replace function aplicar_plantilla_servicios(p_taller_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  cat record;
  v_cat uuid;
  i int;
begin
  for cat in
    select * from (values
      (0,  'Diagnóstico', array[
             'Diagnóstico con escáner',
             'Diagnóstico de testigo encendido (Check Engine)',
             'Diagnóstico de motor',
             'Diagnóstico eléctrico',
             'Diagnóstico de batería y sistema de carga',
             'Diagnóstico de transmisión',
             'Diagnóstico de frenos y ABS',
             'Diagnóstico de suspensión',
             'Diagnóstico de ruidos y vibraciones',
             'Diagnóstico de bolsas de aire (SRS)',
             'Diagnóstico de sobrecalentamiento',
             'Diagnóstico de consumo de combustible',
             'Diagnóstico de fugas (aceite o anticongelante)']),
      (1,  'Mantenimiento', array['Cambio de aceite y filtro','Afinación','Servicio mayor','Servicio por kilometraje','Cambio de filtros de aire y cabina','Revisión de niveles','Revisión antes de viaje']),
      (2,  'Frenos', array['Cambio de balatas','Rectificado de discos o tambores','Servicio completo de frenos','Cambio de líquido de frenos']),
      (3,  'Suspensión y dirección', array['Amortiguadores','Rótulas, terminales y bujes','Dirección hidráulica o eléctrica','Alineación y balanceo']),
      (4,  'Motor', array['Banda o cadena de distribución','Fugas y juntas','Empaque de cabeza','Ajuste de motor']),
      (5,  'Transmisión', array['Servicio de transmisión mecatrónica (DSG / doble embrague)','Reparación de transmisión mecatrónica','Clutch']),
      (6,  'Enfriamiento', array['Servicio de anticongelante','Radiador, termostato o bomba de agua','Ventiladores']),
      (7,  'Eléctrico y electrónico', array['Batería','Alternador o marcha','Fallas eléctricas','Programación de llaves o módulos','Focos y luces']),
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

-- Talleres existentes ---------------------------------------------------------------------------
do $$
declare
  t record;
  v_cat uuid;
  v_nombres text[] := array[
    'Diagnóstico con escáner',
    'Diagnóstico de testigo encendido (Check Engine)',
    'Diagnóstico de motor',
    'Diagnóstico eléctrico',
    'Diagnóstico de batería y sistema de carga',
    'Diagnóstico de transmisión',
    'Diagnóstico de frenos y ABS',
    'Diagnóstico de suspensión',
    'Diagnóstico de ruidos y vibraciones',
    'Diagnóstico de bolsas de aire (SRS)',
    'Diagnóstico de sobrecalentamiento',
    'Diagnóstico de consumo de combustible',
    'Diagnóstico de fugas (aceite o anticongelante)'];
  i int;
begin
  for t in select id from talleres loop
    insert into categorias_servicio (taller_id, nombre, orden)
    values (t.id, 'Diagnóstico', 0)
    on conflict (taller_id, nombre) do update set orden = 0
    returning id into v_cat;

    for i in 1 .. array_length(v_nombres, 1) loop
      -- Si ya existe con ese nombre (los 3 de antes), solo se mueve a la categoría nueva.
      update servicios set categoria_id = v_cat, orden = i
       where taller_id = t.id and nombre = v_nombres[i];
      if not found then
        insert into servicios (taller_id, categoria_id, nombre, tipo, orden)
        values (t.id, v_cat, v_nombres[i], 'deja_auto', i);
      end if;
    end loop;
  end loop;
end $$;
