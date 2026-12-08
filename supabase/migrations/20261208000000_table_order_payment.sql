-- Pedido en mesa pagado en el momento con tarjeta (Culqi).
--
-- Antes: create_table_order lo podía llamar cualquier visitante (anon) y registraba
-- el pedido como pagado en efectivo, para cobrar en caja al final.
-- Ahora: solo el servidor (service_role) lo llama, desde /api/payment/table-charge,
-- que crea el pedido, cobra con Culqi y lo cancela si el cobro falla. Así nadie
-- puede enviar un pedido de mesa a cocina sin pagar.

drop function if exists public.create_table_order(text, text, text, jsonb);

create or replace function public.create_table_order(
  p_table_token    text,
  p_customer_name  text,
  p_customer_notes text,
  p_items          jsonb,
  p_payment_method text default 'culqi'
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_table          public.restaurant_tables%rowtype;
  v_order_id       uuid;
  v_order_number   integer;
  v_item           jsonb;
  v_total          numeric;
  v_product_name   text;
  v_variant_label  text;
  v_unit_price     numeric;
  v_name           text;
begin
  select * into v_table
  from public.restaurant_tables
  where qr_token = p_table_token and is_active = true;

  if not found then
    raise exception 'Mesa no disponible.' using errcode = '22023';
  end if;

  v_total := public.calculate_order_total('dine_in', p_items);
  v_name  := coalesce(nullif(trim(p_customer_name), ''), 'Mesa ' || v_table.label);

  insert into public.orders (
    status, delivery_type, customer_name, customer_phone,
    customer_notes, payment_method, total, table_id
  ) values (
    'pendiente', 'dine_in', left(v_name, 80), '-',
    left(p_customer_notes, 200), p_payment_method::public.payment_method, v_total, v_table.id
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
      order_id, product_id, product_name, variant_id, variant_label, unit_price, quantity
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

revoke execute on function public.create_table_order(text, text, text, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.create_table_order(text, text, text, jsonb, text)
  to service_role;
