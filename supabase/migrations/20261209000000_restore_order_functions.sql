-- Restaura las versiones vigentes de las funciones de pedido.
--
-- En la base quedó la versión de calculate_order_total de 20260902000000, que
-- solo acepta 'delivery' y 'pickup': los pedidos de mesa ('dine_in') fallaban
-- con «Tipo de entrega inválido». Aquí se vuelven a declarar, sin cambios:
-- - calculate_order_total, de 20261115000000_table_ordering (acepta dine_in)
-- - create_order, de 20261119000000_option_stock (reserva stock de opciones)
-- Además, las funciones internas solo las ejecuta el servidor: el público no
-- debe poder llamarlas directamente (en especial la reserva de stock).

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

  if p_delivery_type = 'dine_in' then
    return round(v_subtotal, 2);
  end if;

  return round(v_subtotal + 5.00, 2);
end;
$$;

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
  v_product_name   text;
  v_variant_label  text;
  v_unit_price     numeric;
begin
  -- p_total remains in the signature for client compatibility, but is
  -- intentionally ignored. The database is the pricing authority.
  v_calculated_total := public.calculate_order_total(p_delivery_type, p_items);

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

grant execute on function public.create_order(
  text, text, text, text, text, text, text, numeric, jsonb
) to anon, authenticated, service_role;


revoke execute on function public.calculate_order_total(text, jsonb) from public, anon, authenticated;
revoke execute on function public.resolve_order_item_price(uuid, uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.reserve_order_option_stock(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.calculate_order_total(text, jsonb) to service_role;
