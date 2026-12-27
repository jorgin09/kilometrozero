-- =========================================================
-- Café KM0: inventario y recetas (fase 4)
-- Ejecutar una sola vez, completo, DESPUÉS de schema-cafe-descuentos.sql, en:
--   Supabase Dashboard -> SQL Editor
-- Lo que no tenga receta se sigue vendiendo igual, sin descontar nada.
-- =========================================================

begin;

create table public.cafe_ingredients (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  unit text not null check (unit in ('g', 'ml', 'unidad')),
  -- Puede quedar negativa: vender no se bloquea por un inventario desactualizado
  stock numeric(12,3) not null default 0,
  min_stock numeric(12,3) not null default 0 check (min_stock >= 0),
  cost numeric(12,4) not null default 0 check (cost >= 0) -- por unidad, de la última compra
);

-- Lo que lleva cada tamaño de un producto, o cada extra
create table public.cafe_recipe_items (
  id uuid primary key default gen_random_uuid(),
  size_id uuid references public.cafe_product_sizes(id) on delete cascade,
  extra_id uuid references public.cafe_extras(id) on delete cascade,
  ingredient_id uuid not null references public.cafe_ingredients(id),
  quantity numeric(12,3) not null check (quantity > 0),
  check (num_nonnulls(size_id, extra_id) = 1),
  unique (size_id, ingredient_id),
  unique (extra_id, ingredient_id)
);
create index cafe_recipe_items_ingredient_idx on public.cafe_recipe_items (ingredient_id);

create table public.cafe_stock_movements (
  id uuid primary key default gen_random_uuid(),
  ingredient_id uuid not null references public.cafe_ingredients(id) on delete cascade,
  kind text not null check (kind in ('purchase', 'waste', 'count', 'sale', 'return')),
  quantity numeric(12,3) not null, -- negativa si sale del inventario
  note text,
  order_id uuid references public.cafe_orders(id) on delete set null,
  created_by_name text not null,
  created_at timestamptz not null default now()
);
create index cafe_stock_movements_ingredient_idx on public.cafe_stock_movements (ingredient_id);
create index cafe_stock_movements_order_idx on public.cafe_stock_movements (order_id);
create index cafe_stock_movements_created_idx on public.cafe_stock_movements (created_at);

-- =========================================================
-- Funciones
-- =========================================================

-- La existencia cambia solo con movimientos
create function public.cafe_apply_stock_movement() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.cafe_ingredients set stock = stock + new.quantity where id = new.ingredient_id;
  return new;
end
$$;

create trigger cafe_stock_movements_apply after insert on public.cafe_stock_movements
  for each row execute function public.cafe_apply_stock_movement();

-- cafe_create_order escribe el total al final, cuando ya están todos los productos.
-- El orden por ingrediente evita bloqueos entre dos ventas simultáneas.
create function public.cafe_consume_stock() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.cafe_stock_movements (ingredient_id, kind, quantity, order_id, created_by_name)
  select used.ingredient_id, 'sale', -sum(used.quantity), new.id, new.created_by_name
  from (
    select r.ingredient_id, r.quantity * i.quantity as quantity
    from public.cafe_order_items i
    join public.cafe_recipe_items r on r.size_id = i.size_id
    where i.order_id = new.id
    union all
    select r.ingredient_id, r.quantity * i.quantity
    from public.cafe_order_items i
    cross join jsonb_array_elements(i.extras) e
    join public.cafe_recipe_items r on r.extra_id = (e->>'id')::uuid
    where i.order_id = new.id
  ) used
  group by used.ingredient_id
  order by used.ingredient_id;
  return new;
end
$$;

create trigger cafe_orders_consume_stock after update of total on public.cafe_orders
  for each row execute function public.cafe_consume_stock();

-- Solo se devuelve lo que no se empezó a preparar
create function public.cafe_return_stock() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.cafe_stock_movements (ingredient_id, kind, quantity, order_id, created_by_name)
  select ingredient_id, 'return', -quantity, new.id, coalesce(new.cancelled_by_name, 'Sistema')
  from public.cafe_stock_movements where order_id = new.id and kind = 'sale'
  order by ingredient_id;
  return new;
end
$$;

create trigger cafe_orders_return_stock after update of status on public.cafe_orders
  for each row when (old.status = 'pending' and new.status = 'cancelled')
  execute function public.cafe_return_stock();

-- Compra: suma. Merma: resta. Conteo: p_quantity es lo que hay de verdad.
create function public.cafe_move_stock(
  p_ingredient_id uuid,
  p_kind text,
  p_quantity numeric,
  p_total_cost numeric, -- solo compras; null si no se sabe
  p_note text
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_stock numeric;
  v_quantity numeric := round(p_quantity, 3);
begin
  if public.cafe_role() is distinct from 'owner' then
    raise exception 'Solo el dueño puede cambiar el inventario';
  end if;
  if p_kind is null or p_kind not in ('purchase', 'waste', 'count') then
    raise exception 'Tipo de movimiento inválido';
  end if;
  if v_quantity is null or v_quantity < 0 or (v_quantity = 0 and p_kind <> 'count') then
    raise exception 'Escribe una cantidad válida';
  end if;
  if p_total_cost < 0 then
    raise exception 'El costo no puede ser negativo';
  end if;

  select stock into v_stock from public.cafe_ingredients where id = p_ingredient_id for update;
  if not found then
    raise exception 'El ingrediente ya no existe';
  end if;
  if p_kind = 'purchase' and p_total_cost is not null then
    update public.cafe_ingredients set cost = p_total_cost / v_quantity where id = p_ingredient_id;
  end if;

  insert into public.cafe_stock_movements (ingredient_id, kind, quantity, note, created_by_name)
  values (
    p_ingredient_id, p_kind,
    case p_kind when 'purchase' then v_quantity when 'waste' then -v_quantity
      else v_quantity - v_stock end,
    nullif(trim(left(p_note, 200)), ''),
    (select name from public.cafe_staff where user_id = auth.uid())
  );
end
$$;

-- Reemplaza la receta completa de un tamaño o de un extra
create function public.cafe_save_recipe(
  p_size_id uuid,
  p_extra_id uuid,
  p_items jsonb -- [{ "ingredient_id", "quantity" }]
) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.cafe_role() is distinct from 'owner' then
    raise exception 'Solo el dueño puede editar las recetas';
  end if;
  if num_nonnulls(p_size_id, p_extra_id) <> 1 or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Receta inválida';
  end if;
  delete from public.cafe_recipe_items where size_id = p_size_id or extra_id = p_extra_id;
  insert into public.cafe_recipe_items (size_id, extra_id, ingredient_id, quantity)
  select p_size_id, p_extra_id, (value->>'ingredient_id')::uuid, (value->>'quantity')::numeric
  from jsonb_array_elements(p_items);
exception
  when unique_violation then raise exception 'Hay un ingrediente repetido en la receta';
  when check_violation then raise exception 'Las cantidades deben ser mayores que cero';
end
$$;

-- =========================================================
-- Permisos y Row Level Security: solo el dueño
-- =========================================================

alter table public.cafe_ingredients enable row level security;
alter table public.cafe_recipe_items enable row level security;
alter table public.cafe_stock_movements enable row level security;

revoke all on public.cafe_ingredients, public.cafe_recipe_items, public.cafe_stock_movements
  from anon, authenticated;
grant select on public.cafe_ingredients, public.cafe_recipe_items, public.cafe_stock_movements
  to authenticated;
grant insert (name, unit, min_stock), update (name, unit, min_stock), delete
  on public.cafe_ingredients to authenticated;
grant all on public.cafe_ingredients, public.cafe_recipe_items, public.cafe_stock_movements
  to service_role;

revoke execute on function public.cafe_apply_stock_movement(), public.cafe_consume_stock(),
  public.cafe_return_stock(), public.cafe_move_stock(uuid, text, numeric, numeric, text),
  public.cafe_save_recipe(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.cafe_move_stock(uuid, text, numeric, numeric, text),
  public.cafe_save_recipe(uuid, uuid, jsonb) to authenticated;

create policy "El dueño administra los ingredientes" on public.cafe_ingredients
  for all to authenticated using ((select public.cafe_role()) = 'owner')
  with check ((select public.cafe_role()) = 'owner');
create policy "El dueño ve las recetas" on public.cafe_recipe_items
  for select to authenticated using ((select public.cafe_role()) = 'owner');
create policy "El dueño ve los movimientos" on public.cafe_stock_movements
  for select to authenticated using ((select public.cafe_role()) = 'owner');

commit;
