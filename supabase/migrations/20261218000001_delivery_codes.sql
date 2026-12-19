-- Código de entrega: el cliente lo ve en «Mi pedido» y el repartidor debe ingresarlo.
-- Tabla sin políticas: ni el público ni el repartidor pueden leer el código.
create table public.delivery_codes (
  order_id uuid primary key references public.orders(id) on delete cascade,
  code     text not null default lpad(floor(random() * 10000)::int::text, 4, '0'),
  attempts integer not null default 0
);
alter table public.delivery_codes enable row level security;
revoke all on public.delivery_codes from anon, authenticated;

create or replace function public.create_delivery_code()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.delivery_codes (order_id) values (new.id);
  return new;
end;
$$;
revoke execute on function public.create_delivery_code() from public, anon, authenticated;

create trigger orders_create_delivery_code
  after insert on public.orders
  for each row when (new.delivery_type = 'delivery')
  execute function public.create_delivery_code();

-- Pedidos de delivery que ya estaban abiertos.
insert into public.delivery_codes (order_id)
select id from public.orders
where delivery_type = 'delivery' and status not in ('entregado', 'cancelado');

-- Devuelve 'ok', 'wrong' o 'locked' (5 intentos fallidos; lo cierra el administrador).
create or replace function public.confirm_delivery(p_order_id uuid, p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_code public.delivery_codes%rowtype;
begin
  if public.current_user_role() is distinct from 'delivery' or not exists (
    select 1 from public.orders
    where id = p_order_id and assigned_to = auth.uid() and status = 'en_camino'
  ) then
    raise exception 'Pedido no disponible.' using errcode = '42501';
  end if;

  select * into v_code from public.delivery_codes where order_id = p_order_id for update;
  if v_code.attempts >= 5 then
    return 'locked';
  end if;
  if v_code.code is distinct from p_code then
    update public.delivery_codes set attempts = attempts + 1 where order_id = p_order_id;
    return 'wrong';
  end if;

  update public.orders set status = 'entregado' where id = p_order_id;
  return 'ok';
end;
$$;
revoke execute on function public.confirm_delivery(uuid, text) from public, anon;
grant execute on function public.confirm_delivery(uuid, text) to authenticated;

-- El repartidor ya no puede marcar «entregado» directamente: solo con confirm_delivery.
drop policy if exists "delivery: update assigned orders" on public.orders;
create policy "delivery: update assigned orders"
  on public.orders for update to authenticated
  using (public.current_user_role() = 'delivery' and assigned_to = auth.uid())
  with check (
    public.current_user_role() = 'delivery'
    and assigned_to = auth.uid()
    and status = 'en_camino'
  );
