-- Hora de salida y de entrega, para saber cuánto demora cada delivery.
alter table public.orders
  add column if not exists dispatched_at timestamptz,
  add column if not exists delivered_at  timestamptz;

create or replace function public.stamp_order_delivery_times()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'en_camino' then new.dispatched_at = now(); end if;
    if new.status = 'entregado' then new.delivered_at = now(); end if;
  end if;
  return new;
end;
$$;

create trigger orders_stamp_delivery_times
  before update on public.orders
  for each row execute function public.stamp_order_delivery_times();

-- Recorrido: cada posición que envía el repartidor se conserva (delivery_locations solo guarda la última).
create table public.delivery_route_points (
  id          bigint generated always as identity primary key,
  order_id    uuid not null references public.orders(id) on delete cascade,
  lat         double precision not null,
  lng         double precision not null,
  recorded_at timestamptz not null default now()
);
create index delivery_route_points_order_idx on public.delivery_route_points (order_id, recorded_at);

alter table public.delivery_route_points enable row level security;
revoke all on public.delivery_route_points from anon, authenticated;
grant select on public.delivery_route_points to authenticated;

create policy "admin: read delivery routes"
  on public.delivery_route_points for select to authenticated
  using (public.current_user_role() = 'admin');

create or replace function public.record_delivery_route_point()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.delivery_route_points (order_id, lat, lng) values (new.order_id, new.lat, new.lng);
  return new;
end;
$$;
revoke execute on function public.record_delivery_route_point() from public, anon, authenticated;

create trigger delivery_locations_record_route
  after insert or update on public.delivery_locations
  for each row execute function public.record_delivery_route_point();
