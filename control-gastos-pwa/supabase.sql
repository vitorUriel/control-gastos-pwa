-- Ejecuta este script completo en Supabase: SQL Editor > New query > Run.
-- Es seguro correrlo más de una vez.

-- Tabla 1: categorías (una fila por categoría de cada dispositivo)
create table if not exists categorias (
  owner     text not null,                      -- identificador del dispositivo
  nombre    text not null,
  creado_en timestamptz not null default now(),
  primary key (owner, nombre)
);

-- Tabla 2: gastos
create table if not exists gastos (
  owner     text not null,
  id        text not null,
  monto     numeric(12,2) not null check (monto > 0),
  descr     text not null default '',
  categoria text not null default 'General',
  fecha     date not null default current_date,
  upd       bigint not null,                    -- última modificación (milisegundos), resuelve conflictos
  eliminado boolean not null default false,     -- borrado lógico: permite sincronizar borrados entre dispositivos
  creado_en timestamptz not null default now(),
  primary key (owner, id),
  foreign key (owner, categoria) references categorias (owner, nombre) on update cascade
);
create index if not exists gastos_owner_fecha on gastos (owner, fecha desc);

-- Vista para revisar solo los gastos vigentes
create or replace view gastos_activos with (security_invoker = true) as
  select owner, id, monto, descr, categoria, fecha, creado_en from gastos where not eliminado order by fecha desc;

-- Seguridad: solo el servidor (secret key) puede leer y escribir; el acceso público queda cerrado
alter table categorias enable row level security;
alter table gastos enable row level security;

-- Permisos explícitos para el servidor (algunos proyectos nuevos ya no los dan por defecto)
grant usage on schema public to service_role;
grant select, insert, update, delete on categorias, gastos to service_role;

-- Sincronización: guarda lo que envía el dispositivo (gana el cambio más reciente) y devuelve el estado completo
create or replace function sync_gastos(p_owner text, p_gastos jsonb, p_cats jsonb)
returns jsonb language plpgsql as $$
begin
  insert into categorias (owner, nombre)
    select p_owner, c from jsonb_array_elements_text(p_cats) c
    union select p_owner, g->>'cat' from jsonb_array_elements(p_gastos) g
  on conflict do nothing;

  insert into gastos (owner, id, monto, descr, categoria, fecha, upd, eliminado)
    select p_owner, g->>'id', (g->>'monto')::numeric, g->>'descr', g->>'cat', (g->>'fecha')::date, (g->>'upd')::bigint, (g->>'del')::boolean
    from jsonb_array_elements(p_gastos) g
  on conflict (owner, id) do update
    set monto = excluded.monto, descr = excluded.descr, categoria = excluded.categoria,
        fecha = excluded.fecha, upd = excluded.upd, eliminado = excluded.eliminado
    where excluded.upd >= gastos.upd;

  return jsonb_build_object(
    'gastos', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'monto', monto, 'descr', descr, 'cat', categoria, 'fecha', fecha, 'upd', upd, 'del', 0) order by fecha desc)
                        from gastos where owner = p_owner and not eliminado), '[]'::jsonb),
    'cats', coalesce((select jsonb_agg(nombre order by creado_en) from categorias where owner = p_owner), '[]'::jsonb));
end $$;
revoke all on function sync_gastos(text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function sync_gastos(text, jsonb, jsonb) to service_role;
