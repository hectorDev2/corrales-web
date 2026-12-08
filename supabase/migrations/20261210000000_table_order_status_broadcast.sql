-- Aviso instantáneo del estado de los pedidos de mesa.
--
-- El cliente (anónimo) no puede escuchar la tabla orders en tiempo real por RLS.
-- Este disparador emite por Realtime Broadcast, en el canal público
-- «mesa:<qr_token>», solo el número y el nuevo estado del pedido. El celular, al
-- recibirlo, vuelve a consultar /api/mesa/pedidos, que valida la mesa.
-- El canal depende del código QR de la mesa: al regenerar el QR, el anterior
-- deja de recibir avisos.

create or replace function public.broadcast_table_order_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text;
begin
  select qr_token into v_token from public.restaurant_tables where id = new.table_id;
  if v_token is null then
    return new;
  end if;

  perform realtime.send(
    jsonb_build_object('order_number', new.order_number, 'status', new.status),
    'order_status',
    'mesa:' || v_token,
    false
  );
  return new;
exception when others then
  -- Un fallo del aviso nunca debe impedir que cocina cambie el estado.
  raise warning 'broadcast_table_order_status: %', sqlerrm;
  return new;
end;
$$;

revoke execute on function public.broadcast_table_order_status() from public, anon, authenticated;

drop trigger if exists orders_broadcast_table_status on public.orders;
create trigger orders_broadcast_table_status
  after update of status on public.orders
  for each row
  when (new.table_id is not null and old.status is distinct from new.status)
  execute function public.broadcast_table_order_status();
