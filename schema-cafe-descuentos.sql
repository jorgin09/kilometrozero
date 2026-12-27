-- =========================================================
-- Café KM0: descuentos y cortesías (fase 3)
-- Ejecutar una sola vez, completo, DESPUÉS de schema-cafe-caja.sql, en:
--   Supabase Dashboard -> SQL Editor
-- La versión anterior de la página sigue funcionando después de ejecutarlo.
-- =========================================================

begin;

-- El dueño define qué descuentos existen y cuáles puede usar el barista.
-- Una cortesía es un descuento del 100 %.
create table public.cafe_discounts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  kind text not null check (kind in ('percent', 'amount')),
  value numeric(10,2) not null check (value > 0),
  owner_only boolean not null default true,
  available boolean not null default true,
  -- Porcentajes enteros: así la pantalla y la base redondean igual
  check (kind <> 'percent' or (value <= 100 and value = trunc(value)))
);

-- Se copian al vender. `total` ya tiene restado el descuento: es lo que se cobra.
alter table public.cafe_orders
  add column discount_name text,
  add column discount_note text,
  add column discount_amount numeric(10,2) not null default 0 check (discount_amount >= 0);

-- =========================================================
-- Funciones
-- =========================================================

drop function public.cafe_create_order(uuid, text, text, numeric, jsonb);

-- Registra una venta. Los precios y el descuento salen siempre de la base de datos;
-- p_expected_total es lo que vio el barista: si no coincide, no se cobra.
create function public.cafe_create_order(
  p_request_id uuid,
  p_payment_method text,
  p_customer_name text,
  p_expected_total numeric,
  p_items jsonb, -- [{ "size_id", "quantity", "extra_ids": [], "notes" }]
  p_discount_id uuid default null,
  p_discount_note text default null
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
  v_rule public.cafe_discounts;
  v_discount numeric := 0;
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

  if p_discount_id is not null then
    select * into v_rule from public.cafe_discounts where id = p_discount_id and available;
    if not found then
      raise exception 'Ese descuento ya no está disponible. Quítalo para cobrar.';
    end if;
    if v_rule.owner_only and v_staff.role <> 'owner' then
      raise exception 'Solo el dueño puede aplicar ese descuento';
    end if;
    v_discount := case v_rule.kind
      when 'percent' then round(v_total * v_rule.value / 100, 2)
      else least(v_rule.value, v_total)
    end;
    v_total := v_total - v_discount;
  end if;

  if v_total is distinct from p_expected_total then
    raise exception 'Los precios cambiaron. Revisa el nuevo total y vuelve a cobrar.';
  end if;

  update public.cafe_orders
  set total = v_total, discount_amount = v_discount, discount_name = v_rule.name,
      discount_note = case when v_rule.id is not null
        then nullif(trim(left(p_discount_note, 200)), '') end
  where id = v_order_id;
  return v_number;
end
$$;

-- Reporte entre dos fechas de Guatemala, ambas incluidas. Las ventas ya tienen
-- restado el descuento; el total por producto es antes de descuentos.
create or replace function public.cafe_report(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_start timestamptz := p_from::timestamp at time zone 'America/Guatemala';
  v_end timestamptz := (p_to + 1)::timestamp at time zone 'America/Guatemala';
begin
  if public.cafe_role() is distinct from 'owner' then
    raise exception 'Solo el dueño puede ver los reportes';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 92 then
    raise exception 'Elige un periodo de hasta 93 días';
  end if;

  return (
    with sales as (
      select id, total, discount_name, discount_amount, created_at at time zone 'America/Guatemala' as local_time
      from public.cafe_orders
      where created_at >= v_start and created_at < v_end and status <> 'cancelled'
    )
    select jsonb_build_object(
      'orders', (select count(*) from sales),
      'total', (select coalesce(sum(total), 0) from sales),
      'expenses', (select coalesce(sum(amount), 0) from public.cafe_cash_movements
        where kind = 'expense' and created_at >= v_start and created_at < v_end),
      'discounts', (
        select coalesce(jsonb_agg(jsonb_build_object('name', d.name, 'orders', d.orders, 'total', d.total)
          order by d.total desc, d.name), '[]'::jsonb)
        from (
          select discount_name as name, count(*) as orders, sum(discount_amount) as total
          from sales where discount_name is not null group by discount_name
        ) d),
      'by_day', (
        select jsonb_agg(jsonb_build_object('day', d.day, 'orders', d.orders, 'total', d.total) order by d.day)
        from (
          select g::date as day, count(s.id) as orders, coalesce(sum(s.total), 0) as total
          from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') g
          left join sales s on s.local_time::date = g::date
          group by g
        ) d),
      'by_hour', (
        select jsonb_agg(jsonb_build_object('hour', h.hour, 'orders', h.orders, 'total', h.total) order by h.hour)
        from (
          select g as hour, count(s.id) as orders, coalesce(sum(s.total), 0) as total
          from generate_series(0, 23) g
          left join sales s on extract(hour from s.local_time) = g
          group by g
        ) h),
      'products', (
        select coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'quantity', p.quantity, 'total', p.total)
          order by p.quantity desc, p.total desc, p.name), '[]'::jsonb)
        from (
          select i.product_name as name, sum(i.quantity) as quantity, sum(i.unit_price * i.quantity) as total
          from public.cafe_order_items i join sales s on s.id = i.order_id
          group by i.product_name
        ) p)
    )
  );
end
$$;

-- =========================================================
-- Permisos y Row Level Security
-- =========================================================

alter table public.cafe_discounts enable row level security;
revoke all on public.cafe_discounts from anon, authenticated;
grant select, insert, update, delete on public.cafe_discounts to authenticated;
grant all on public.cafe_discounts to service_role;

revoke execute on function
  public.cafe_create_order(uuid, text, text, numeric, jsonb, uuid, text) from public, anon;
grant execute on function
  public.cafe_create_order(uuid, text, text, numeric, jsonb, uuid, text) to authenticated;

create policy "El barista ve los descuentos que puede usar" on public.cafe_discounts
  for select to authenticated
  using ((select public.cafe_role()) is not null and not owner_only);
create policy "El dueño administra los descuentos" on public.cafe_discounts
  for all to authenticated using ((select public.cafe_role()) = 'owner')
  with check ((select public.cafe_role()) = 'owner');

commit;

-- Avisa a la API de Supabase que la función cambió
notify pgrst, 'reload schema';
