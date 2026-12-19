-- La vitrina guarda el pedido listo que espera al mozo (no un plato suelto).
alter table public.kitchen_showcase
  drop column if exists label,
  add column if not exists order_id uuid references public.orders(id) on delete set null;
