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
