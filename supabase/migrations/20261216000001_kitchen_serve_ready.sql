-- Cocina puede retirar de su pantalla los pedidos listos de mesa y recojo (listo → entregado).
-- Delivery queda fuera: lo entrega el repartidor.
drop policy if exists "cocina: serve ready orders" on public.orders;
create policy "cocina: serve ready orders"
  on public.orders for update to authenticated
  using (
    public.current_user_role() = 'cocina'
    and status = 'listo'
    and delivery_type in ('dine_in', 'pickup')
  )
  with check (
    public.current_user_role() = 'cocina'
    and status = 'entregado'
    and delivery_type in ('dine_in', 'pickup')
  );
