-- Zonas de delivery con su precio, dibujadas desde /admin/delivery/zonas.
create table public.delivery_zones (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(trim(name)) between 1 and 60),
  fee        numeric(6, 2) not null check (fee >= 0),
  -- Cada punto es (longitud, latitud).
  area       polygon not null check (npoints(area) between 3 and 200),
  created_at timestamptz not null default now()
);

alter table public.delivery_zones enable row level security;
revoke all on public.delivery_zones from anon;
grant select, insert, update, delete on public.delivery_zones to authenticated;

create policy "admin: manage delivery_zones"
  on public.delivery_zones for all to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- Precio del delivery en un punto; null si ninguna zona lo cubre. Si dos se cruzan, la más barata.
-- Mientras no haya zonas se cobra S/ 5 en todas partes, como antes.
create or replace function public.delivery_fee(p_lat double precision, p_lng double precision)
returns numeric
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.delivery_zones)
      then (select min(fee) from public.delivery_zones where area @> point(p_lng, p_lat))
    else 5.00
  end;
$$;

revoke execute on function public.delivery_fee(double precision, double precision) from public;
grant execute on function public.delivery_fee(double precision, double precision)
  to anon, authenticated, service_role;

-- Solo suma los productos: el delivery lo agrega create_order. El recojo en tienda ya no lo paga.
create or replace function public.calculate_order_total(
  p_delivery_type text,
  p_items jsonb
)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_item_price numeric;
  v_subtotal numeric := 0;
  v_item_count integer;
begin
  if p_delivery_type not in ('delivery', 'pickup', 'dine_in') then
    raise exception 'Tipo de entrega inválido.' using errcode = '22023';
  end if;

  if jsonb_typeof(p_items) <> 'array' then
    raise exception 'Los productos del pedido son inválidos.' using errcode = '22023';
  end if;

  v_item_count := jsonb_array_length(p_items);
  if v_item_count < 1 or v_item_count > 50 then
    raise exception 'El pedido debe tener entre 1 y 50 líneas.' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if not (v_item ? 'product_id')
      or not (v_item ? 'variant_id')
      or not (v_item ? 'quantity')
      or (v_item->>'quantity') !~ '^[1-9][0-9]*$'
      or (v_item->>'quantity')::integer > 99 then
      raise exception 'La línea del pedido es inválida.' using errcode = '22023';
    end if;

    select resolved.unit_price
      into v_item_price
    from public.resolve_order_item_price(
      (v_item->>'product_id')::uuid,
      (v_item->>'variant_id')::uuid,
      coalesce(v_item->'selected_options', '[]'::jsonb)
    ) resolved;

    v_subtotal := v_subtotal + (v_item_price * (v_item->>'quantity')::integer);
  end loop;

  return round(v_subtotal, 2);
end;
$$;

-- Igual que antes, más el precio de la zona según la ubicación del cliente.
create or replace function public.create_order(
  p_delivery_type        text,
  p_customer_name        text,
  p_customer_phone       text,
  p_customer_address     text,
  p_customer_notes       text,
  p_customer_location_url text,
  p_payment_method       text,
  p_total                numeric,
  p_items                jsonb
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id       uuid;
  v_order_number   integer;
  v_item           jsonb;
  v_calculated_total numeric;
  v_delivery_fee   numeric;
  v_product_name   text;
  v_variant_label  text;
  v_unit_price     numeric;
begin
  -- p_total remains in the signature for client compatibility, but is
  -- intentionally ignored. The database is the pricing authority.
  v_calculated_total := public.calculate_order_total(p_delivery_type, p_items);

  if p_delivery_type = 'delivery' then
    v_delivery_fee := public.delivery_fee(
      substring(p_customer_location_url from '[?&]mlat=(-?[0-9]+(?:\.[0-9]+)?)(?:&|$)')::double precision,
      substring(p_customer_location_url from '[?&]mlon=(-?[0-9]+(?:\.[0-9]+)?)(?:&|$)')::double precision
    );
    if v_delivery_fee is null then
      raise exception 'Aún no llegamos a esa ubicación. Elige otra o recoge en tienda.'
        using errcode = 'DZ001';
    end if;
    v_calculated_total := v_calculated_total + v_delivery_fee;
  end if;

  insert into public.orders (
    status,
    delivery_type,
    customer_name,
    customer_phone,
    customer_address,
    customer_notes,
    customer_location_url,
    payment_method,
    total
  ) values (
    'pendiente',
    p_delivery_type::public.delivery_type,
    p_customer_name,
    p_customer_phone,
    p_customer_address,
    p_customer_notes,
    p_customer_location_url,
    p_payment_method::public.payment_method,
    v_calculated_total
  )
  returning id, order_number into v_order_id, v_order_number;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    select resolved.product_name, resolved.variant_label, resolved.unit_price
      into v_product_name, v_variant_label, v_unit_price
    from public.resolve_order_item_price(
      (v_item->>'product_id')::uuid,
      (v_item->>'variant_id')::uuid,
      coalesce(v_item->'selected_options', '[]'::jsonb)
    ) resolved;

    insert into public.order_items (
      order_id,
      product_id,
      product_name,
      variant_id,
      variant_label,
      unit_price,
      quantity
    ) values (
      v_order_id,
      (v_item->>'product_id')::uuid,
      v_product_name,
      (v_item->>'variant_id')::uuid,
      v_variant_label,
      v_unit_price,
      (v_item->>'quantity')::integer
    );
  end loop;

  perform public.reserve_order_option_stock(v_order_id, p_items);

  return v_order_number;
end;
$$;
