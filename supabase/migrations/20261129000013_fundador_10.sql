-- MYRAC APPOINTMENTS — Precio fundador: de 15 a 10 lugares (decisión de Oscar, 29-nov-2026).
-- Debe coincidir con LUGARES_FUNDADOR en src/lib/fundador.ts.
create or replace function lugares_fundador() returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, 10 - (select count(*) from suscripciones where fundador))::int;
$$;
