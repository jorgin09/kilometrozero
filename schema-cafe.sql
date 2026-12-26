-- =========================================================
-- Café KM0: login con roles, menú, pedidos y ventas (fase 1)
-- Ejecutar una sola vez, completo, en:
--   Supabase Dashboard -> SQL Editor
-- No modifica las tablas de la tienda.
-- =========================================================

begin;

-- Personal. Tener cuenta en Supabase Auth no da acceso al café:
-- además hay que estar aquí y activo.
create table public.cafe_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  role text not null check (role in ('owner', 'barista')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Menú
create table public.cafe_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  position int not null default 0
);

create table public.cafe_products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.cafe_categories(id),
  name text not null check (length(trim(name)) > 0),
  available boolean not null default true,
  allows_extras boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.cafe_product_sizes (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.cafe_products(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  price numeric(10,2) not null check (price >= 0),
  position int not null default 0
);

create table public.cafe_extras (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  price numeric(10,2) not null check (price >= 0),
  available boolean not null default true
);

-- Pedidos. Los nombres y precios se copian al vender, para que
-- editar o borrar el menú no altere las ventas anteriores.
create table public.cafe_orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  request_id uuid not null unique, -- evita duplicados si se reintenta el envío
  status text not null default 'pending'
    check (status in ('pending', 'preparing', 'delivered', 'cancelled')),
  payment_method text not null check (payment_method in ('cash', 'card', 'transfer')),
  total numeric(10,2) not null default 0,
  customer_name text,
  created_by uuid references auth.users(id) on delete set null,
  created_by_name text not null,
  created_at timestamptz not null default now(),
  cancelled_by_name text,
  cancelled_at timestamptz
);

create index cafe_orders_created_at_idx on public.cafe_orders (created_at);

create table public.cafe_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.cafe_orders(id) on delete cascade,
  product_id uuid references public.cafe_products(id) on delete set null,
  size_id uuid references public.cafe_product_sizes(id) on delete set null,
  product_name text not null,
  size_name text not null,
  extras jsonb not null default '[]', -- [{ "id", "name", "price" }]
  notes text,
  unit_price numeric(10,2) not null, -- incluye extras
  quantity int not null check (quantity between 1 and 99),
  position int not null default 0
);

create index cafe_order_items_order_idx on public.cafe_order_items (order_id);
create index cafe_products_category_idx on public.cafe_products (category_id);
create index cafe_product_sizes_product_idx on public.cafe_product_sizes (product_id);

-- =========================================================
-- Funciones
-- =========================================================

-- Rol del usuario actual, o null si no es personal activo.
create function public.cafe_role() returns text
language sql stable security definer set search_path = ''
as $$
  select role from public.cafe_staff where user_id = auth.uid() and active
$$;

-- Inicio del día de hoy en Guatemala.
create function public.cafe_today_start() returns timestamptz
language sql stable set search_path = ''
as $$
  select date_trunc('day', now() at time zone 'America/Guatemala')
    at time zone 'America/Guatemala'
$$;

-- Guarda un producto con sus tamaños en una sola transacción.
-- Corre con los permisos del usuario: las políticas RLS también aplican.
create function public.cafe_save_product(
  p_id uuid,
  p_category_id uuid,
  p_name text,
  p_available boolean,
  p_allows_extras boolean,
  p_sizes jsonb -- [{ "id"?: uuid, "name": text, "price": number }]
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_size jsonb;
  v_size_id uuid;
  v_keep uuid[] := '{}';
  v_pos int := 0;
begin
  if public.cafe_role() is distinct from 'owner' then
    raise exception 'Solo el dueño puede editar el menú';
  end if;
  if jsonb_typeof(p_sizes) is distinct from 'array' or jsonb_array_length(p_sizes) = 0 then
    raise exception 'El producto necesita al menos un tamaño con precio';
  end if;

  if v_id is null then
    insert into public.cafe_products (category_id, name, available, allows_extras)
    values (p_category_id, trim(p_name), p_available, p_allows_extras)
    returning id into v_id;
  else
    update public.cafe_products
    set category_id = p_category_id, name = trim(p_name),
        available = p_available, allows_extras = p_allows_extras
    where id = v_id;
    if not found then
      raise exception 'El producto ya no existe';
    end if;
  end if;

  for v_size in select value from jsonb_array_elements(p_sizes) loop
    v_size_id := null;
    if v_size->>'id' is not null then
      update public.cafe_product_sizes
      set name = trim(v_size->>'name'), price = (v_size->>'price')::numeric, position = v_pos
      where id = (v_size->>'id')::uuid and product_id = v_id
      returning id into v_size_id;
    end if;
    if v_size_id is null then
      insert into public.cafe_product_sizes (product_id, name, price, position)
      values (v_id, trim(v_size->>'name'), (v_size->>'price')::numeric, v_pos)
      returning id into v_size_id;
    end if;
    v_keep := v_keep || v_size_id;
    v_pos := v_pos + 1;
  end loop;

  delete from public.cafe_product_sizes
  where product_id = v_id and id <> all (v_keep);

  return v_id;
end
$$;

-- Registra una venta. Los precios salen siempre de la base de datos;
-- p_expected_total es lo que vio el barista: si no coincide, no se cobra.
create function public.cafe_create_order(
  p_request_id uuid,
  p_payment_method text,
  p_customer_name text,
  p_expected_total numeric,
  p_items jsonb -- [{ "size_id", "quantity", "extra_ids": [], "notes" }]
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.cafe_staff;
  v_order_id uuid;
  v_number bigint;
  v_item jsonb;
  v_line record;
  v_extra_ids uuid[];
  v_extras jsonb;
  v_extras_count int;
  v_extras_total numeric;
  v_quantity int;
  v_total numeric := 0;
  v_pos int := 0;
begin
  select * into v_staff from public.cafe_staff where user_id = auth.uid() and active;
  if not found then
    raise exception 'No tienes acceso al café';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array'
    or jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'El pedido está vacío o tiene demasiados productos';
  end if;
  if p_payment_method is null or p_payment_method not in ('cash', 'card', 'transfer') then
    raise exception 'Forma de pago inválida';
  end if;

  insert into public.cafe_orders
    (request_id, payment_method, customer_name, created_by, created_by_name)
  values
    (p_request_id, p_payment_method, nullif(trim(left(p_customer_name, 80)), ''),
     v_staff.user_id, v_staff.name)
  on conflict (request_id) do nothing
  returning id, number into v_order_id, v_number;

  -- Reintento de un pedido que ya se guardó: devolver el mismo número.
  if v_order_id is null then
    select number into v_number from public.cafe_orders
    where request_id = p_request_id and created_by = v_staff.user_id;
    if v_number is null then
      raise exception 'Identificador de pedido inválido';
    end if;
    return v_number;
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_quantity := (v_item->>'quantity')::int;
    if v_quantity is null or v_quantity not between 1 and 99 then
      raise exception 'Cantidad inválida';
    end if;

    select s.id as size_id, s.name as size_name, s.price,
           p.id as product_id, p.name as product_name, p.allows_extras
    into v_line
    from public.cafe_product_sizes s
    join public.cafe_products p on p.id = s.product_id
    where s.id = (v_item->>'size_id')::uuid and p.available;
    if not found then
      raise exception 'Un producto del pedido ya no está disponible. Quítalo para cobrar.';
    end if;

    select coalesce(array_agg(distinct value::uuid), '{}') into v_extra_ids
    from jsonb_array_elements_text(coalesce(v_item->'extra_ids', '[]'::jsonb));

    select count(*), coalesce(sum(price), 0),
           coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'price', price)
             order by name), '[]'::jsonb)
    into v_extras_count, v_extras_total, v_extras
    from public.cafe_extras
    where id = any (v_extra_ids) and available;

    if v_extras_count <> cardinality(v_extra_ids)
      or (v_extras_count > 0 and not v_line.allows_extras) then
      raise exception 'Un extra del pedido ya no está disponible. Quita ese producto y agrégalo de nuevo.';
    end if;

    insert into public.cafe_order_items
      (order_id, product_id, size_id, product_name, size_name, extras, notes,
       unit_price, quantity, position)
    values
      (v_order_id, v_line.product_id, v_line.size_id, v_line.product_name, v_line.size_name,
       v_extras, nullif(trim(left(v_item->>'notes', 200)), ''),
       v_line.price + v_extras_total, v_quantity, v_pos);

    v_total := v_total + (v_line.price + v_extras_total) * v_quantity;
    v_pos := v_pos + 1;
  end loop;

  if v_total is distinct from p_expected_total then
    raise exception 'Los precios cambiaron. Revisa el nuevo total y vuelve a cobrar.';
  end if;

  update public.cafe_orders set total = v_total where id = v_order_id;
  return v_number;
end
$$;

-- Avanza el estado de un pedido. Solo el dueño puede anular.
create function public.cafe_set_order_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_role text := public.cafe_role();
  v_current text;
begin
  if v_role is null then
    raise exception 'No tienes acceso al café';
  end if;

  select status into v_current from public.cafe_orders where id = p_id for update;
  if not found then
    raise exception 'El pedido no existe';
  end if;
  if v_current = p_status then
    return;
  end if;

  if p_status = 'cancelled' then
    if v_role <> 'owner' then
      raise exception 'Solo el dueño puede anular pedidos';
    end if;
    update public.cafe_orders
    set status = 'cancelled', cancelled_at = now(),
        cancelled_by_name = (select name from public.cafe_staff where user_id = auth.uid())
    where id = p_id;
  elsif (v_current = 'pending' and p_status in ('preparing', 'delivered'))
     or (v_current = 'preparing' and p_status = 'delivered') then
    update public.cafe_orders set status = p_status where id = p_id;
  else
    raise exception 'El pedido ya cambió de estado. Actualiza la pantalla.';
  end if;
end
$$;

-- =========================================================
-- Permisos y Row Level Security
-- =========================================================

alter table public.cafe_staff enable row level security;
alter table public.cafe_categories enable row level security;
alter table public.cafe_products enable row level security;
alter table public.cafe_product_sizes enable row level security;
alter table public.cafe_extras enable row level security;
alter table public.cafe_orders enable row level security;
alter table public.cafe_order_items enable row level security;

revoke all on public.cafe_staff, public.cafe_categories, public.cafe_products,
  public.cafe_product_sizes, public.cafe_extras, public.cafe_orders,
  public.cafe_order_items from anon, authenticated;

grant select on public.cafe_staff, public.cafe_categories, public.cafe_products,
  public.cafe_product_sizes, public.cafe_extras, public.cafe_orders,
  public.cafe_order_items to authenticated;
grant insert, update, delete on public.cafe_categories, public.cafe_products,
  public.cafe_product_sizes, public.cafe_extras to authenticated;
grant all on public.cafe_staff, public.cafe_categories, public.cafe_products,
  public.cafe_product_sizes, public.cafe_extras, public.cafe_orders,
  public.cafe_order_items to service_role;

revoke execute on function public.cafe_role(), public.cafe_today_start(),
  public.cafe_save_product(uuid, uuid, text, boolean, boolean, jsonb),
  public.cafe_create_order(uuid, text, text, numeric, jsonb),
  public.cafe_set_order_status(uuid, text) from public, anon;
grant execute on function public.cafe_role(), public.cafe_today_start(),
  public.cafe_save_product(uuid, uuid, text, boolean, boolean, jsonb),
  public.cafe_create_order(uuid, text, text, numeric, jsonb),
  public.cafe_set_order_status(uuid, text) to authenticated;

create policy "Cada quien ve su ficha; el dueño, todas"
  on public.cafe_staff for select to authenticated
  using (user_id = (select auth.uid()) or (select public.cafe_role()) = 'owner');

create policy "El personal ve las categorías" on public.cafe_categories
  for select to authenticated using ((select public.cafe_role()) is not null);
create policy "El dueño edita las categorías" on public.cafe_categories
  for all to authenticated using ((select public.cafe_role()) = 'owner')
  with check ((select public.cafe_role()) = 'owner');

create policy "El personal ve los productos" on public.cafe_products
  for select to authenticated using ((select public.cafe_role()) is not null);
create policy "El dueño edita los productos" on public.cafe_products
  for all to authenticated using ((select public.cafe_role()) = 'owner')
  with check ((select public.cafe_role()) = 'owner');

create policy "El personal ve los tamaños" on public.cafe_product_sizes
  for select to authenticated using ((select public.cafe_role()) is not null);
create policy "El dueño edita los tamaños" on public.cafe_product_sizes
  for all to authenticated using ((select public.cafe_role()) = 'owner')
  with check ((select public.cafe_role()) = 'owner');

create policy "El personal ve los extras" on public.cafe_extras
  for select to authenticated using ((select public.cafe_role()) is not null);
create policy "El dueño edita los extras" on public.cafe_extras
  for all to authenticated using ((select public.cafe_role()) = 'owner')
  with check ((select public.cafe_role()) = 'owner');

-- Los pedidos solo se escriben con las funciones de arriba.
-- El barista ve los de hoy y los que sigan abiertos; el dueño, todos.
create policy "Pedidos visibles según el rol" on public.cafe_orders
  for select to authenticated using (
    (select public.cafe_role()) = 'owner'
    or (
      (select public.cafe_role()) = 'barista'
      and (created_at >= (select public.cafe_today_start())
        or status in ('pending', 'preparing'))
    )
  );

create policy "Detalle visible si el pedido lo es" on public.cafe_order_items
  for select to authenticated using (
    exists (select 1 from public.cafe_orders o where o.id = order_id)
  );

commit;
