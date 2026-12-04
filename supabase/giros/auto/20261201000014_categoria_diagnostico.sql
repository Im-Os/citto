-- Citto Auto — Migración 0014: categoría "Diagnóstico" con 13 tipos de diagnóstico (1-dic-2026).
-- Se aplicó directo en la base `myrac-appointments` el 1-dic y no estaba en el repositorio.
-- Este archivo la reconstruye a partir de la función vigente en esa base (leída el 3-dic-2026),
-- para que una base de talleres nueva quede igual. Es solo de talleres: NO se aplica en dental.
-- Es idempotente: correrla otra vez en la base actual no cambia nada.

create or replace function public.aplicar_plantilla_servicios(p_taller_id uuid)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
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
$function$;

-- Talleres existentes: crear la categoría y mover a ella los servicios de diagnóstico que ya tenían.
do $$
declare t record; v_cat uuid;
begin
  for t in select id from talleres loop
    perform aplicar_plantilla_servicios(t.id);
    select id into v_cat from categorias_servicio where taller_id = t.id and nombre = 'Diagnóstico';
    update servicios set categoria_id = v_cat
     where taller_id = t.id and nombre like 'Diagnóstico%' and categoria_id is distinct from v_cat;
  end loop;
end $$;
