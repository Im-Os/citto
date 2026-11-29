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
