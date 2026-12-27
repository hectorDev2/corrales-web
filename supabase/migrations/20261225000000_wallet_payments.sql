-- Pago con billetera (Yape, Lemon) a la cuenta del negocio.
-- El celular de caja registra cada pago recibido y el cajero lo asigna a un pedido.
-- El pedido (payment_method = 'yape') no pasa a cocina hasta completar su total.

-- Nombre con el que el cliente dice haber pagado, para que el cajero lo reconozca.
alter table public.orders add column if not exists wallet_payer text;

create table public.wallet_payments (
  id           uuid primary key default gen_random_uuid(),
  -- Id del aviso en el celular: reenviarlo no crea otro pago.
  notice_id    text not null unique check (length(notice_id) between 1 and 300),
  wallet       text not null check (length(wallet) between 1 and 40),
  payer        text not null check (length(payer) between 1 and 160),
  amount_cents integer not null check (amount_cents between 1 and 10000000),
  received_at  timestamptz not null,
  order_id     uuid references public.orders(id) on delete restrict,
  assigned_at  timestamptz,
  assigned_by  uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index wallet_payments_received_idx on public.wallet_payments (received_at);
create index wallet_payments_order_idx on public.wallet_payments (order_id);

alter table public.wallet_payments enable row level security;
revoke all on public.wallet_payments from anon, authenticated;
grant select on public.wallet_payments to authenticated;

create policy "caja: read wallet payments"
  on public.wallet_payments for select to authenticated
  using (public.current_user_role() in ('cajero', 'admin'));

-- Se escribe solo con estas funciones.
create or replace function public.register_wallet_payment(
  p_notice_id text, p_wallet text, p_payer text, p_amount_cents integer, p_received_at timestamptz
)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if coalesce(public.current_user_role() not in ('cajero', 'admin'), true) then
    raise exception 'Acceso denegado.' using errcode = '42501';
  end if;
  insert into public.wallet_payments (notice_id, wallet, payer, amount_cents, received_at)
  values (p_notice_id, p_wallet, p_payer, p_amount_cents, p_received_at)
  on conflict (notice_id) do nothing;
  select id into v_id from public.wallet_payments where notice_id = p_notice_id;
  return v_id;
end;
$$;

-- Asigna un pago a un pedido y, si ya se completó el total, lo marca como pagado.
create or replace function public.assign_wallet_payment(p_payment_id uuid, p_order_id uuid)
returns table (total_cents integer, paid_cents integer)
language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders%rowtype;
begin
  if coalesce(public.current_user_role() not in ('cajero', 'admin'), true) then
    raise exception 'Acceso denegado.' using errcode = '42501';
  end if;

  -- Bloquea el pedido: dos asignaciones a la vez no pueden sumar sobre un dato viejo.
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.payment_method <> 'yape' or v_order.status <> 'pendiente'
     or v_order.paid_at is not null then
    raise exception 'Ese pedido ya no espera un pago.' using errcode = 'P0001';
  end if;

  update public.wallet_payments
     set order_id = p_order_id, assigned_at = now(), assigned_by = auth.uid()
   where id = p_payment_id and order_id is null;
  if not found then
    raise exception 'Ese pago ya estaba usado.' using errcode = 'P0001';
  end if;

  total_cents := round(v_order.total * 100)::integer;
  select sum(amount_cents)::integer into paid_cents
    from public.wallet_payments where order_id = p_order_id;
  if paid_cents >= total_cents then
    update public.orders set paid_at = now() where id = p_order_id;
  end if;
  return next;
end;
$$;

-- Pedidos por cobrar, para la app de caja (el cajero no lee los pedidos web directamente).
create or replace function public.pending_wallet_orders()
returns table (
  id uuid, order_number integer, customer_name text, wallet_payer text,
  total_cents integer, paid_cents integer, created_at timestamptz
)
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(public.current_user_role() not in ('cajero', 'admin'), true) then
    raise exception 'Acceso denegado.' using errcode = '42501';
  end if;
  return query
    select o.id, o.order_number, o.customer_name, o.wallet_payer,
           round(o.total * 100)::integer,
           coalesce((select sum(p.amount_cents) from public.wallet_payments p
                      where p.order_id = o.id), 0)::integer,
           o.created_at
      from public.orders o
     where o.payment_method = 'yape' and o.status = 'pendiente' and o.paid_at is null
     order by o.created_at;
end;
$$;

revoke execute on function public.register_wallet_payment(text, text, text, integer, timestamptz) from public, anon;
revoke execute on function public.assign_wallet_payment(uuid, uuid) from public, anon;
revoke execute on function public.pending_wallet_orders() from public, anon;
grant execute on function public.register_wallet_payment(text, text, text, integer, timestamptz) to authenticated;
grant execute on function public.assign_wallet_payment(uuid, uuid) to authenticated;
grant execute on function public.pending_wallet_orders() to authenticated;

-- La regla vive en la base: ninguna pantalla puede preparar un pedido sin pago completo.
create or replace function public.require_wallet_payment()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.payment_method = 'yape' and new.paid_at is null
     and old.status = 'pendiente' and new.status not in ('pendiente', 'cancelado') then
    raise exception 'El pago de este pedido está incompleto.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger orders_require_wallet_payment
  before update of status on public.orders
  for each row execute function public.require_wallet_payment();
