-- Citto — La prueba gratis de un negocio nuevo pasa de 30 a 15 días (decisión de Oscar, 3-dic-2026).
-- Aplica a todos los giros: se corre igual en cada base (talleres y dental).
-- Reescribe en su lugar cada función que crea la suscripción de prueba (crear_taller y las que
-- inserten 'prueba' con 30 días), sin copiar su cuerpo: así respeta la versión vigente de cada base.
-- No toca las pruebas que ya existen. Debe coincidir con DIAS_PRUEBA en src/giros/index.ts.
do $$
declare
  r record;
  viejo constant text := $q$'prueba', now() + interval '30 days'$q$;
  nuevo constant text := $q$'prueba', now() + interval '15 days'$q$;
begin
  for r in
    select p.oid
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
      and position(viejo in pg_get_functiondef(p.oid)) > 0
  loop
    execute replace(pg_get_functiondef(r.oid), viejo, nuevo);
  end loop;
end $$;
