-- PASO 1 de 2: perfil "cajero" y método de pago "pos" (tarjeta con terminal en la mesa).
-- Ejecuta este archivo SOLO; luego 20261215000001_cashier_policies.sql.
-- (Postgres no permite usar un valor de enum nuevo en la misma transacción en que se crea.)
alter type public.user_role add value if not exists 'cajero';
alter type public.payment_method add value if not exists 'pos';
