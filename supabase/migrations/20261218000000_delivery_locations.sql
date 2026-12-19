-- Última posición del repartidor por pedido, para el seguimiento del cliente.
-- Tabla aparte: escribir en orders dispararía recargas en cocina y admin cada pocos segundos.
create table public.delivery_locations (
  order_id   uuid primary key references public.orders(id) on delete cascade,
  lat        double precision not null check (lat between -90 and 90),
  lng        double precision not null check (lng between -180 and 180),
  updated_at timestamptz not null default now()
);

alter table public.delivery_locations enable row level security;
revoke all on public.delivery_locations from anon;
grant select, insert, update on public.delivery_locations to authenticated;

-- El público no lee esta tabla: la entrega /api/pedido con la clave de servicio.
create policy "delivery: share location of own orders"
  on public.delivery_locations for all to authenticated
  using (
    public.current_user_role() = 'delivery'
    and exists (select 1 from public.orders o where o.id = order_id and o.assigned_to = auth.uid())
  )
  with check (
    public.current_user_role() = 'delivery'
    and exists (
      select 1 from public.orders o
      where o.id = order_id and o.assigned_to = auth.uid() and o.status = 'en_camino'
    )
  );
