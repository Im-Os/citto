-- MYRAC APPOINTMENTS — Códigos de invitación creados por el dueño del taller (1-dic-2026).
--
-- Antes solo el admin de la plataforma podía crear códigos de acceso. Ahora el dueño puede invitar
-- a su equipo desde "Equipo": crea un código con un rol, lo manda por WhatsApp y la persona lo
-- escribe en "Tengo un código de acceso". Los códigos de equipo son de un solo uso y caducan en 7 días.

alter table codigos_alta add column if not exists expira_en timestamptz;
alter table codigos_alta add column if not exists creado_por uuid references auth.users(id) on delete set null;

-- Reclamar respeta la caducidad (los códigos del admin no caducan: expira_en = null).
create or replace function reclamar_taller(p_codigo text) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare c codigos_alta;
begin
  if auth.uid() is null then raise exception 'SIN_SESION'; end if;
  select * into c from codigos_alta
  where codigo = upper(trim(p_codigo)) and usado_en is null
    and (expira_en is null or expira_en > now())
  for update;
  if not found then raise exception 'CODIGO_INVALIDO'; end if;

  insert into usuarios_taller (taller_id, auth_user_id, rol, nombre)
  values (c.taller_id, auth.uid(), c.rol, nombre_usuario_actual())
  on conflict (taller_id, auth_user_id) do update set rol = excluded.rol;

  update codigos_alta set usado_en = now(), usado_por = auth.uid() where codigo = c.codigo;
  return c.taller_id;
end;
$$;

create or replace function crear_codigo_equipo(p_taller_id uuid, p_rol rol_taller) returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  azar bytea;
  prefijo text;
  v_codigo text;
  i int;
begin
  if not es_dueno(p_taller_id) then raise exception 'SIN_PERMISO'; end if;
  if (select count(*) from codigos_alta
       where taller_id = p_taller_id and usado_en is null and expira_en > now()) >= 20 then
    raise exception 'DEMASIADOS_CODIGOS';
  end if;

  select coalesce(nullif(left(regexp_replace(upper(translate(nombre, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')), '[^A-Z0-9]', '', 'g'), 6), ''), 'TALLER')
    into prefijo from talleres where id = p_taller_id;

  loop
    azar := uuid_send(gen_random_uuid());
    v_codigo := prefijo || '-';
    for i in 0 .. 7 loop
      if i = 4 then v_codigo := v_codigo || '-'; end if;
      v_codigo := v_codigo || substr(letras, (get_byte(azar, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from codigos_alta where codigo = v_codigo);
  end loop;

  insert into codigos_alta (codigo, taller_id, rol, expira_en, creado_por)
  values (v_codigo, p_taller_id, p_rol, now() + interval '7 days', auth.uid());
  return v_codigo;
end;
$$;

create or replace function codigos_equipo(p_taller_id uuid)
returns table (codigo text, rol rol_taller, creado_en timestamptz, expira_en timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not es_dueno(p_taller_id) then raise exception 'SIN_PERMISO'; end if;
  return query
    select c.codigo, c.rol, c.creado_en, c.expira_en from codigos_alta c
    where c.taller_id = p_taller_id and c.usado_en is null and c.expira_en > now()
    order by c.creado_en desc;
end;
$$;

create or replace function cancelar_codigo_equipo(p_taller_id uuid, p_codigo text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not es_dueno(p_taller_id) then raise exception 'SIN_PERMISO'; end if;
  delete from codigos_alta where taller_id = p_taller_id and codigo = p_codigo and usado_en is null;
end;
$$;

revoke execute on function crear_codigo_equipo(uuid, rol_taller) from public, anon;
revoke execute on function codigos_equipo(uuid) from public, anon;
revoke execute on function cancelar_codigo_equipo(uuid, text) from public, anon;
grant execute on function crear_codigo_equipo(uuid, rol_taller) to authenticated;
grant execute on function codigos_equipo(uuid) to authenticated;
grant execute on function cancelar_codigo_equipo(uuid, text) to authenticated;
