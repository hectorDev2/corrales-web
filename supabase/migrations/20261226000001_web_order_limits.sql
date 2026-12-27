-- Horario, pausa y máximo de pedidos web por hora, editables desde /admin/atencion.
-- La base los hace cumplir; los pedidos de mesa no se limitan.
create table public.store_settings (
  id                  int primary key default 1 check (id = 1),
  paused              boolean not null default false,
  -- null = sin tope.
  max_orders_per_hour int check (max_orders_per_hour between 1 and 500),
  -- shortcut: el mismo horario todos los días y sin pasar de medianoche; ampliar si el local lo necesita.
  opens_at            time not null default '11:00',
  closes_at           time not null default '22:00',
  check (opens_at < closes_at)
);
insert into public.store_settings default values;

alter table public.store_settings enable row level security;
revoke all on public.store_settings from anon, authenticated;
grant select, update on public.store_settings to authenticated;

create policy "admin: manage store_settings"
  on public.store_settings for all to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

create index if not exists orders_created_at_idx on public.orders (created_at);

-- Motivo, para el cliente, por el que ahora no se aceptan pedidos web; null si se aceptan.
create or replace function public.web_orders_closed_reason()
returns text
language plpgsql stable security definer set search_path = public as $$
declare
  s       public.store_settings%rowtype;
  v_now   timestamp := now() at time zone 'America/Lima';
  v_until timestamp;
begin
  select * into s from public.store_settings where id = 1;

  if v_now::time < s.opens_at or v_now::time >= s.closes_at then
    return format('Ahora estamos cerrados. Recibimos pedidos de %s a %s.',
      to_char(s.opens_at, 'HH24:MI'), to_char(s.closes_at, 'HH24:MI'));
  end if;

  if s.paused then
    return 'Pausamos los pedidos web por un momento. Vuelve a intentar en unos minutos.';
  end if;

  if s.max_orders_per_hour is not null then
    -- Con el tope lleno, se libera un lugar cuando el pedido número «tope» (del más nuevo al más viejo) cumple una hora.
    select (o.created_at + interval '1 hour') at time zone 'America/Lima' into v_until
      from public.orders o
     where o.created_at > now() - interval '1 hour'
       and o.delivery_type in ('delivery', 'pickup')
       and o.status <> 'cancelado'
     order by o.created_at desc
     offset s.max_orders_per_hour - 1 limit 1;

    if v_until is not null then
      if v_until::date > v_now::date or v_until::time >= s.closes_at then
        return 'Por hoy ya llegamos al máximo de pedidos. ¡Te esperamos mañana!';
      end if;
      -- Se redondea al minuto siguiente para no invitar a volver antes de tiempo.
      return format('Estamos al máximo de pedidos. Puedes volver a pedir desde las %s.',
        to_char(v_until + interval '1 minute', 'HH24:MI'));
    end if;
  end if;

  return null;
end;
$$;

revoke execute on function public.web_orders_closed_reason() from public;
grant execute on function public.web_orders_closed_reason() to anon, authenticated, service_role;

create or replace function public.guard_web_order()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_reason text;
begin
  -- De a uno: dos pedidos simultáneos no pueden tomar el último lugar.
  perform pg_advisory_xact_lock(hashtext('web_orders'));
  v_reason := public.web_orders_closed_reason();
  if v_reason is not null then
    raise exception '%', v_reason using errcode = 'DZ002';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_web_order() from public, anon, authenticated;

create trigger orders_guard_web_order
  before insert on public.orders
  for each row when (new.delivery_type in ('delivery', 'pickup'))
  execute function public.guard_web_order();

-- Los pedidos web solo entran por el servidor, que valida nombre, teléfono y dirección.
revoke execute on function public.create_order(
  text, text, text, text, text, text, text, numeric, jsonb
) from public, anon, authenticated;
