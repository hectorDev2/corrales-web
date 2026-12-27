-- Los pagos con billetera se asignan solos, sin que toque nada el cajero.
-- Cada pedido se cobra con céntimos distintos: el monto exacto dice de qué pedido es.
-- Si pagan otro monto, decide el nombre. Si hay duda, no se asigna y queda para caja.

-- Monto a pagar con billetera: el total menos 1 a 99 céntimos.
alter table public.orders add column if not exists wallet_cents integer check (wallet_cents > 0);

create or replace function public.wallet_due(o public.orders)
returns integer language sql stable set search_path = public as $$
  select coalesce(o.wallet_cents, round(o.total * 100)::integer);
$$;

-- Lo que falta pagar de un pedido.
create or replace function public.wallet_missing(o public.orders)
returns integer language sql stable security definer set search_path = public as $$
  select public.wallet_due(o) - coalesce(
    (select sum(amount_cents) from public.wallet_payments where order_id = o.id), 0)::integer;
$$;

create or replace function public.set_wallet_cents()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Un pedido a la vez: dos simultáneos no pueden recibir el mismo monto.
  perform pg_advisory_xact_lock(hashtext('wallet'));
  select round(new.total * 100)::integer - d into new.wallet_cents
    from generate_series(1, 99) d
   where round(new.total * 100)::integer - d > 0
     and not exists (
       select 1 from public.orders o
        where o.payment_method = 'yape' and o.status = 'pendiente' and o.paid_at is null
          and o.created_at > now() - interval '3 hours'
          and public.wallet_missing(o) = round(new.total * 100)::integer - d)
   order by d limit 1;
  return new;
end;
$$;

create trigger orders_set_wallet_cents
  before insert on public.orders
  for each row when (new.payment_method = 'yape' and new.status = 'pendiente')
  execute function public.set_wallet_cents();

create or replace function public.wallet_words(p_name text)
returns text[] language sql immutable set search_path = public as $$
  select coalesce(array_agg(distinct w), '{}')
    from regexp_split_to_table(
      upper(translate(p_name, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')), '[^A-Z]+') w
   where length(w) > 2 and w not in ('DEL', 'LOS', 'LAS');
$$;

-- Misma persona: el nombre más corto está entero en el otro y tiene al menos dos palabras.
-- «Rosa Quispe» es «ROSA QUISPE MAMANI», pero no su hermano «JUAN QUISPE MAMANI».
create or replace function public.wallet_same_person(a text, b text)
returns boolean language sql immutable set search_path = public as $$
  select least(cardinality(x), cardinality(y)) >= 2 and (x <@ y or y <@ x)
    from (select public.wallet_words(a) x, public.wallet_words(b) y) n;
$$;

-- Suma un pago a un pedido y, si ya se completó, lo marca como pagado. Uso interno.
create or replace function public.apply_wallet_payment(p_payment_id uuid, p_order_id uuid, p_by uuid)
returns table (total_cents integer, paid_cents integer)
language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext('wallet'));
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.payment_method <> 'yape' or v_order.status <> 'pendiente'
     or v_order.paid_at is not null then
    raise exception 'Ese pedido ya no espera un pago.' using errcode = 'P0001';
  end if;

  update public.wallet_payments
     set order_id = p_order_id, assigned_at = now(), assigned_by = p_by
   where id = p_payment_id and order_id is null;
  if not found then
    raise exception 'Ese pago ya estaba usado.' using errcode = 'P0001';
  end if;

  total_cents := public.wallet_due(v_order);
  paid_cents := total_cents - public.wallet_missing(v_order);
  if paid_cents >= total_cents then
    update public.orders set paid_at = now() where id = p_order_id;
  end if;
  return next;
end;
$$;

-- Busca el pedido de cada pago reciente sin asignar. Uso interno.
create or replace function public.match_wallet_payments()
returns void language plpgsql security definer set search_path = public as $$
declare
  p public.wallet_payments%rowtype;
  v_both uuid[];
  v_amount uuid[];
  v_name uuid[];
  v_order uuid;
begin
  perform pg_advisory_xact_lock(hashtext('wallet'));
  for p in
    select * from public.wallet_payments
     where order_id is null and received_at > now() - interval '3 hours'
     order by received_at
  loop
    select coalesce(array_agg(c.id) filter (where c.amount and c.name), '{}'),
           coalesce(array_agg(c.id) filter (where c.amount), '{}'),
           coalesce(array_agg(c.id) filter (where c.name), '{}')
      into v_both, v_amount, v_name
      from (
        select o.id,
               public.wallet_missing(o) = p.amount_cents as amount,
               exists (
                 select 1
                   from unnest(o.customer_name || string_to_array(coalesce(o.wallet_payer, ''), ',')) n
                  where public.wallet_same_person(n, p.payer)) as name
          from public.orders o
         where o.payment_method = 'yape' and o.status = 'pendiente' and o.paid_at is null
           -- Un pago anterior al pedido no es suyo (un minuto por si el reloj del celular difiere).
           and p.received_at between o.created_at - interval '1 minute'
                                 and o.created_at + interval '3 hours'
      ) c;

    v_order := case
      when cardinality(v_both) = 1 then v_both[1]
      when cardinality(v_amount) = 1 and cardinality(v_name) = 0 then v_amount[1]
      when cardinality(v_name) = 1 and cardinality(v_amount) = 0 then v_name[1]
    end;
    if v_order is not null then
      perform public.apply_wallet_payment(p.id, v_order, null);
    end if;
  end loop;
end;
$$;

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
  -- Lo que registra el cajero a mano ya tiene pedido elegido.
  if p_notice_id not like 'manual:%' then
    perform public.match_wallet_payments();
  end if;
  return v_id;
end;
$$;

-- Respaldo de caja para los pagos que no se pudieron identificar.
create or replace function public.assign_wallet_payment(p_payment_id uuid, p_order_id uuid)
returns table (total_cents integer, paid_cents integer)
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.current_user_role() not in ('cajero', 'admin'), true) then
    raise exception 'Acceso denegado.' using errcode = '42501';
  end if;
  return query select * from public.apply_wallet_payment(p_payment_id, p_order_id, auth.uid());
end;
$$;

-- El cliente dice quién paga (pueden ser varios) y se vuelve a buscar. Solo desde el servidor web.
create or replace function public.add_wallet_payer(p_order_id uuid, p_name text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('wallet'));
  update public.orders
     set wallet_payer = concat_ws(', ', wallet_payer, trim(replace(p_name, ',', ' ')))
   where id = p_order_id and payment_method = 'yape' and status = 'pendiente' and paid_at is null
     and length(coalesce(wallet_payer, '')) < 400;
  if not found then
    return false;
  end if;
  perform public.match_wallet_payments();
  return true;
end;
$$;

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
           public.wallet_due(o), public.wallet_due(o) - public.wallet_missing(o), o.created_at
      from public.orders o
     where o.payment_method = 'yape' and o.status = 'pendiente' and o.paid_at is null
     order by o.created_at;
end;
$$;

revoke execute on function public.wallet_due(public.orders) from public, anon, authenticated;
revoke execute on function public.wallet_missing(public.orders) from public, anon, authenticated;
revoke execute on function public.apply_wallet_payment(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.match_wallet_payments() from public, anon, authenticated;
revoke execute on function public.add_wallet_payer(uuid, text) from public, anon, authenticated;
grant execute on function public.add_wallet_payer(uuid, text) to service_role;
