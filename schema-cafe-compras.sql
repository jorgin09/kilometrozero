-- =========================================================
-- Café KM0: proveedores y compras (fase 5)
-- Ejecutar una sola vez, completo, DESPUÉS de schema-cafe-inventario.sql, en:
--   Supabase Dashboard -> SQL Editor
-- =========================================================

begin;

create table public.cafe_suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  phone text,
  note text
);

-- Los nombres se copian para que editar o borrar no altere las compras anteriores
create table public.cafe_purchases (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  request_id uuid not null unique, -- evita duplicados si se reintenta el envío
  supplier_id uuid references public.cafe_suppliers(id),
  supplier_name text not null,
  purchased_on date not null,
  document text, -- número de factura o recibo
  -- register: efectivo de la caja del café. other: banco u otro. pending: por pagar.
  payment text not null check (payment in ('register', 'other', 'pending')),
  total numeric(12,2) not null default 0,
  created_by_name text not null,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz
);
create index cafe_purchases_supplier_idx on public.cafe_purchases (supplier_id);
create index cafe_purchases_date_idx on public.cafe_purchases (purchased_on);

create table public.cafe_purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.cafe_purchases(id) on delete cascade,
  ingredient_id uuid references public.cafe_ingredients(id) on delete set null,
  ingredient_name text not null,
  unit text not null,
  quantity numeric(12,3) not null check (quantity > 0),
  cost numeric(12,2) not null check (cost >= 0), -- total de la línea
  position int not null default 0
);
create index cafe_purchase_items_purchase_idx on public.cafe_purchase_items (purchase_id);
create index cafe_purchase_items_ingredient_idx on public.cafe_purchase_items (ingredient_id);

-- =========================================================
-- Funciones
-- =========================================================

-- Uso interno: mueve efectivo en la caja abierta
create function public.cafe_purchase_cash(p_kind text, p_amount numeric, p_description text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_shift uuid;
begin
  if p_amount = 0 then
    return;
  end if;
  select id into v_shift from public.cafe_shifts where closed_at is null for share;
  if v_shift is null then
    raise exception 'La caja está cerrada. Ábrela o elige otra forma de pago.';
  end if;
  insert into public.cafe_cash_movements (shift_id, kind, amount, description, created_by_name)
  values (v_shift, p_kind, p_amount, left(p_description, 200),
          (select name from public.cafe_staff where user_id = auth.uid()));
end
$$;

-- Registra la compra, suma las existencias y actualiza el costo de los ingredientes
create function public.cafe_save_purchase(
  p_request_id uuid,
  p_supplier_id uuid,
  p_purchased_on date,
  p_document text,
  p_payment text,
  p_items jsonb -- [{ "ingredient_id", "quantity", "cost" }]
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff text;
  v_supplier text;
  v_id uuid;
  v_number bigint;
  v_line record;
  v_ingredient public.cafe_ingredients;
  v_total numeric := 0;
begin
  if public.cafe_role() is distinct from 'owner' then
    raise exception 'Solo el dueño puede registrar compras';
  end if;
  select name into v_staff from public.cafe_staff where user_id = auth.uid();
  select name into v_supplier from public.cafe_suppliers where id = p_supplier_id;
  if v_supplier is null then
    raise exception 'Elige un proveedor';
  end if;
  if p_purchased_on is null
    or p_purchased_on > (now() at time zone 'America/Guatemala')::date then
    raise exception 'La fecha de compra no es válida';
  end if;
  if p_payment is null or p_payment not in ('register', 'other', 'pending') then
    raise exception 'Elige cómo se pagó';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Agrega al menos un ingrediente';
  end if;

  insert into public.cafe_purchases
    (request_id, supplier_id, supplier_name, purchased_on, document, payment, created_by_name)
  values (p_request_id, p_supplier_id, v_supplier, p_purchased_on,
          nullif(trim(left(p_document, 60)), ''), p_payment, v_staff)
  on conflict (request_id) do nothing
  returning id, number into v_id, v_number;
  if v_id is null then
    select number into v_number from public.cafe_purchases where request_id = p_request_id;
    return v_number;
  end if;

  -- En orden de ingrediente, igual que las ventas, para no bloquearse entre sí
  for v_line in
    select (value->>'ingredient_id')::uuid as ingredient_id,
           round((value->>'quantity')::numeric, 3) as quantity,
           round((value->>'cost')::numeric, 2) as cost, ordinality
    from jsonb_array_elements(p_items) with ordinality
    order by 1, ordinality
  loop
    if v_line.quantity is null or v_line.quantity <= 0 or v_line.cost is null or v_line.cost < 0 then
      raise exception 'Revisa las cantidades y los costos';
    end if;
    update public.cafe_ingredients set cost = v_line.cost / v_line.quantity
    where id = v_line.ingredient_id returning * into v_ingredient;
    if not found then
      raise exception 'Un ingrediente ya no existe. Actualiza la pantalla.';
    end if;
    insert into public.cafe_purchase_items
      (purchase_id, ingredient_id, ingredient_name, unit, quantity, cost, position)
    values (v_id, v_ingredient.id, v_ingredient.name, v_ingredient.unit,
            v_line.quantity, v_line.cost, v_line.ordinality);
    insert into public.cafe_stock_movements
      (ingredient_id, kind, quantity, note, created_by_name)
    values (v_ingredient.id, 'purchase', v_line.quantity,
            'Compra #' || v_number || ' · ' || v_supplier, v_staff);
    v_total := v_total + v_line.cost;
  end loop;

  update public.cafe_purchases set total = v_total where id = v_id;
  if p_payment = 'register' then
    perform public.cafe_purchase_cash('expense', v_total,
      'Compra #' || v_number || ' · ' || v_supplier);
  end if;
  return v_number;
end
$$;

-- Marca como pagada una compra pendiente
create function public.cafe_pay_purchase(p_id uuid, p_payment text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_purchase public.cafe_purchases;
begin
  if public.cafe_role() is distinct from 'owner' then
    raise exception 'Solo el dueño puede pagar compras';
  end if;
  if p_payment is null or p_payment not in ('register', 'other') then
    raise exception 'Elige cómo se pagó';
  end if;
  update public.cafe_purchases set payment = p_payment
  where id = p_id and payment = 'pending' and cancelled_at is null
  returning * into v_purchase;
  if not found then
    raise exception 'Esta compra ya no está pendiente';
  end if;
  if p_payment = 'register' then
    perform public.cafe_purchase_cash('expense', v_purchase.total,
      'Compra #' || v_purchase.number || ' · ' || v_purchase.supplier_name);
  end if;
end
$$;

-- Anula una compra: resta las existencias y, si salió de la caja, devuelve el efectivo.
-- El costo del ingrediente no cambia: se corrige con la siguiente compra.
create function public.cafe_cancel_purchase(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_purchase public.cafe_purchases;
begin
  if public.cafe_role() is distinct from 'owner' then
    raise exception 'Solo el dueño puede anular compras';
  end if;
  update public.cafe_purchases set cancelled_at = now()
  where id = p_id and cancelled_at is null returning * into v_purchase;
  if not found then
    raise exception 'Esta compra ya está anulada';
  end if;
  insert into public.cafe_stock_movements (ingredient_id, kind, quantity, note, created_by_name)
  select ingredient_id, 'return', -sum(quantity), 'Compra #' || v_purchase.number || ' anulada',
         (select name from public.cafe_staff where user_id = auth.uid())
  from public.cafe_purchase_items
  where purchase_id = p_id and ingredient_id is not null
  group by ingredient_id order by ingredient_id;
  if v_purchase.payment = 'register' then
    perform public.cafe_purchase_cash('deposit', v_purchase.total,
      'Compra #' || v_purchase.number || ' anulada');
  end if;
end
$$;

-- =========================================================
-- Permisos y Row Level Security: solo el dueño
-- =========================================================

alter table public.cafe_suppliers enable row level security;
alter table public.cafe_purchases enable row level security;
alter table public.cafe_purchase_items enable row level security;

revoke all on public.cafe_suppliers, public.cafe_purchases, public.cafe_purchase_items
  from anon, authenticated;
grant select, insert, update, delete on public.cafe_suppliers to authenticated;
grant select on public.cafe_purchases, public.cafe_purchase_items to authenticated;
grant all on public.cafe_suppliers, public.cafe_purchases, public.cafe_purchase_items
  to service_role;

revoke execute on function public.cafe_purchase_cash(text, numeric, text),
  public.cafe_save_purchase(uuid, uuid, date, text, text, jsonb),
  public.cafe_pay_purchase(uuid, text), public.cafe_cancel_purchase(uuid)
  from public, anon, authenticated;
grant execute on function public.cafe_save_purchase(uuid, uuid, date, text, text, jsonb),
  public.cafe_pay_purchase(uuid, text), public.cafe_cancel_purchase(uuid) to authenticated;

create policy "El dueño administra los proveedores" on public.cafe_suppliers
  for all to authenticated using ((select public.cafe_role()) = 'owner')
  with check ((select public.cafe_role()) = 'owner');
create policy "El dueño ve las compras" on public.cafe_purchases
  for select to authenticated using ((select public.cafe_role()) = 'owner');
create policy "El dueño ve el detalle de las compras" on public.cafe_purchase_items
  for select to authenticated using ((select public.cafe_role()) = 'owner');

commit;
