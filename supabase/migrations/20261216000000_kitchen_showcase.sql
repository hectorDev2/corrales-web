-- Vitrina de cocina: 5 espacios con lo que ya está listo para servir.
-- Compartida entre todas las pantallas de cocina (por eso vive en la base y no en el navegador).
create table if not exists public.kitchen_showcase (
  slot       smallint    primary key check (slot between 1 and 5),
  label      text,       -- null = espacio vacío; mismo formato que el contador: «Producto · variante»
  updated_at timestamptz not null default now()
);

insert into public.kitchen_showcase (slot) select generate_series(1, 5) on conflict do nothing;

alter table public.kitchen_showcase enable row level security;

drop policy if exists "kitchen: read showcase" on public.kitchen_showcase;
create policy "kitchen: read showcase"
  on public.kitchen_showcase for select to authenticated
  using (public.current_user_role() in ('cocina', 'admin'));

-- Solo se puede cambiar el contenido de los 5 espacios; no crear ni borrar filas.
drop policy if exists "kitchen: update showcase" on public.kitchen_showcase;
create policy "kitchen: update showcase"
  on public.kitchen_showcase for update to authenticated
  using (public.current_user_role() in ('cocina', 'admin'))
  with check (public.current_user_role() in ('cocina', 'admin'));

alter publication supabase_realtime add table public.kitchen_showcase;
