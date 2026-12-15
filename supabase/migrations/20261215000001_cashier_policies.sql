-- PASO 2 de 2: cobro en caja de pedidos de mesa (efectivo o POS).
-- cash_tendered = billete con el que paga el cliente (para calcular el vuelto).
-- paid_at       = lo marca el cajero al cobrar; null = aún por cobrar.
alter table public.orders
  add column if not exists cash_tendered numeric(10, 2) check (cash_tendered >= 0),
  add column if not exists paid_at timestamptz;

-- El cajero solo lee pedidos de mesa; no puede editar nada directamente.
drop policy if exists "cajero: read table orders" on public.orders;
create policy "cajero: read table orders"
  on public.orders for select to authenticated
  using (public.current_user_role() = 'cajero' and table_id is not null);

drop policy if exists "cajero: read order items" on public.order_items;
create policy "cajero: read order items"
  on public.order_items for select to authenticated
  using (public.current_user_role() = 'cajero');

drop policy if exists "cajero: read tables" on public.restaurant_tables;
create policy "cajero: read tables"
  on public.restaurant_tables for select to authenticated
  using (public.current_user_role() = 'cajero');

-- Única escritura del cajero: marcar como cobrado (RLS no limita columnas, por eso una función).
create or replace function public.confirm_table_payment(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows integer;
begin
  if public.current_user_role() not in ('cajero', 'admin') then
    raise exception 'Acceso denegado.' using errcode = '42501';
  end if;

  update public.orders
     set paid_at = now()
   where id = p_order_id
     and table_id is not null
     and paid_at is null
     and status <> 'cancelado'
     and payment_method in ('cash', 'pos');

  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$$;

revoke execute on function public.confirm_table_payment(uuid) from public, anon;
grant execute on function public.confirm_table_payment(uuid) to authenticated;
