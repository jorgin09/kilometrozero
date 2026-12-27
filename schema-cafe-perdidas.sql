-- =========================================================
-- Café KM0: pérdidas (fase 6)
-- Ejecutar una sola vez, completo, DESPUÉS de schema-cafe-compras.sql, en:
--   Supabase Dashboard -> SQL Editor
-- El barista las registra sin ver costos. Solo el dueño ve cuánto costaron y las anula.
-- =========================================================

begin;

create table public.cafe_losses (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique, -- evita duplicados si se reintenta el envío
  -- El nombre se copia, para que editar el menú no altere lo ya registrado
  item_name text not null,
  unit text not null check (unit in ('g', 'ml', 'unidad')),
  quantity numeric(12,3) not null check (quantity > 0),
  reason text not null check (reason in ('expired', 'spilled', 'badly_made', 'returned', 'other')),
  note text,
  cost numeric(10,2), -- null si no se sabe: sin receta o sin compras registradas
  created_by_name text not null,
  created_at timestamptz not null default now(),
  cancelled_by_name text,
  cancelled_at timestamptz
);
create index cafe_losses_created_idx on public.cafe_losses (created_at);

alter table public.cafe_stock_movements
  add column loss_id uuid references public.cafe_losses(id) on delete set null;
create index cafe_stock_movements_loss_idx on public.cafe_stock_movements (loss_id);

-- =========================================================
-- Funciones
-- =========================================================

-- Un producto descuenta toda su receta; un ingrediente, solo su cantidad
create function public.cafe_register_loss(
  p_request_id uuid,
  p_size_id uuid,
  p_ingredient_id uuid,
  p_quantity numeric,
  p_reason text,
  p_note text
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_name text;
  v_unit text := 'unidad';
  v_cost numeric;
  v_quantity numeric := round(p_quantity, 3);
  v_note text := nullif(trim(left(p_note, 200)), '');
  v_staff text;
begin
  if public.cafe_role() is null then
    raise exception 'Tu cuenta no tiene acceso al café';
  end if;
  if p_reason is null or p_reason not in ('expired', 'spilled', 'badly_made', 'returned', 'other') then
    raise exception 'Elige el motivo';
  end if;
  if p_reason = 'other' and v_note is null then
    raise exception 'Escribe en la nota qué pasó';
  end if;
  if num_nonnulls(p_size_id, p_ingredient_id) <> 1 then
    raise exception 'Elige qué se perdió';
  end if;
  -- El tope evita errores de dedo y también descarta 'NaN', que es mayor que todo
  if v_quantity is null or v_quantity <= 0 or v_quantity > 100000
    or (p_size_id is not null and (v_quantity > 99 or v_quantity <> trunc(v_quantity))) then
    raise exception 'Escribe una cantidad válida';
  end if;

  if p_size_id is not null then
    select p.name || ' · ' || s.name into v_name
    from public.cafe_product_sizes s join public.cafe_products p on p.id = s.product_id
    where s.id = p_size_id;
  else
    select name, unit into v_name, v_unit from public.cafe_ingredients where id = p_ingredient_id;
  end if;
  if v_name is null then
    raise exception 'Ya no existe. Actualiza la pantalla.';
  end if;
  select name into v_staff from public.cafe_staff where user_id = auth.uid();

  insert into public.cafe_losses
    (request_id, item_name, unit, quantity, reason, note, created_by_name)
  values (p_request_id, v_name, v_unit, v_quantity, p_reason, v_note, v_staff)
  on conflict (request_id) do nothing
  returning id into v_id;
  if v_id is null then
    return;
  end if;

  -- En orden de ingrediente, igual que las ventas, para no bloquearse entre sí
  insert into public.cafe_stock_movements
    (ingredient_id, kind, quantity, note, loss_id, created_by_name)
  select used.ingredient_id, 'waste', -used.quantity,
         case when p_size_id is null then v_note else concat_ws(' · ', v_name, v_note) end,
         v_id, v_staff
  from (
    select p_ingredient_id as ingredient_id, v_quantity as quantity
    where p_ingredient_id is not null
    union all
    select ingredient_id, quantity * v_quantity
    from public.cafe_recipe_items where size_id = p_size_id
  ) used
  order by used.ingredient_id;

  select sum(-m.quantity * i.cost) into v_cost
  from public.cafe_stock_movements m join public.cafe_ingredients i on i.id = m.ingredient_id
  where m.loss_id = v_id;
  update public.cafe_losses set cost = nullif(round(v_cost, 2), 0) where id = v_id;
end
$$;

-- Anula un registro equivocado y devuelve las existencias
create function public.cafe_cancel_loss(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_loss public.cafe_losses;
begin
  if public.cafe_role() is distinct from 'owner' then
    raise exception 'Solo el dueño puede anular pérdidas';
  end if;
  update public.cafe_losses
  set cancelled_at = now(),
      cancelled_by_name = (select name from public.cafe_staff where user_id = auth.uid())
  where id = p_id and cancelled_at is null returning * into v_loss;
  if not found then
    raise exception 'Esta pérdida ya está anulada';
  end if;
  insert into public.cafe_stock_movements
    (ingredient_id, kind, quantity, note, loss_id, created_by_name)
  select ingredient_id, 'return', -quantity, 'Pérdida anulada', p_id, v_loss.cancelled_by_name
  from public.cafe_stock_movements where loss_id = p_id and kind = 'waste'
  order by ingredient_id;
end
$$;

-- Lo que necesita el barista para registrar: ingredientes y pérdidas de hoy, sin
-- existencias ni costos
create function public.cafe_loss_board() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.cafe_role() is null then
    raise exception 'Tu cuenta no tiene acceso al café';
  end if;
  return jsonb_build_object(
    'ingredients', (
      select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'unit', unit)
        order by name), '[]'::jsonb)
      from public.cafe_ingredients),
    'losses', (
      select coalesce(jsonb_agg(to_jsonb(l) - 'cost' - 'request_id' order by l.created_at desc), '[]'::jsonb)
      from public.cafe_losses l where l.created_at >= public.cafe_today_start())
  );
end
$$;

-- =========================================================
-- Permisos y Row Level Security: la tabla tiene costos, solo la lee el dueño
-- =========================================================

alter table public.cafe_losses enable row level security;
revoke all on public.cafe_losses from anon, authenticated;
grant select on public.cafe_losses to authenticated;
grant all on public.cafe_losses to service_role;

revoke execute on function
  public.cafe_register_loss(uuid, uuid, uuid, numeric, text, text),
  public.cafe_cancel_loss(uuid), public.cafe_loss_board() from public, anon;
grant execute on function
  public.cafe_register_loss(uuid, uuid, uuid, numeric, text, text),
  public.cafe_cancel_loss(uuid), public.cafe_loss_board() to authenticated;

create policy "El dueño ve las pérdidas" on public.cafe_losses
  for select to authenticated using ((select public.cafe_role()) = 'owner');

commit;
