-- Endurecimiento de seguridad (5-dic-2026) — auditoría de seguridad.
--
-- Fija search_path = public en TODA función de public que no lo tenga. Sin un search_path fijo,
-- una función podría resolver nombres contra un esquema que un atacante controle (secuestro de
-- search_path). Las funciones SECURITY DEFINER del proyecto ya lo fijaban; esto cubre también
-- los ayudantes que quedaban sin él (hoy_taller, solo_digitos).
--
-- Es idempotente: no hace nada sobre las funciones que ya lo tienen. Aplicado en Auto y Dental.

do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
  loop
    execute format('alter function %s set search_path = public', r.sig);
  end loop;
end $$;
