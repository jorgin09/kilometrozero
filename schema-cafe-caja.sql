-- =========================================================
-- Café KM0: caja y reportes (fase 2)
-- Ejecutar una sola vez, completo, DESPUÉS de schema-cafe.sql, en:
--   Supabase Dashboard -> SQL Editor
-- Desde aquí hay que abrir la caja para poder vender.
-- =========================================================

begin;

create table public.cafe_shifts (
  id uuid primary key default gen_random_uuid(),
  opening_cash numeric(10,2) not null check (opening_cash >= 0),
  opened_by_name text not null,
  opened_at timestamptz not null default now(),
  closed_by_name text,
  closed_at timestamptz,
  expected_cash numeric(10,2), -- se calcula y se guarda al cerrar
  counted_cash numeric(10,2) check (counted_cash >= 0),
  note text
);

-- Solo puede haber una caja abierta a la vez
create unique index cafe_shifts_one_open_idx on public.cafe_shifts ((true))
  where closed_at is null;
create index cafe_shifts_closed_at_idx on public.cafe_shifts (closed_at);

create table public.cafe_cash_movements (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null references public.cafe_shifts(id),
  kind text not null check (kind in ('expense', 'withdrawal', 'deposit')),
  amount numeric(10,2) not null check (amount > 0),
  description text not null check (length(trim(description)) > 0),
  created_by_name text not null,
  created_at timestamptz not null default now()
);

create index cafe_cash_movements_shift_idx on public.cafe_cash_movements (shift_id);
create index cafe_cash_movements_created_idx on public.cafe_cash_movements (created_at);

alter table public.cafe_orders add column shift_id uuid references public.cafe_shifts(id);
create index cafe_orders_shift_idx on public.cafe_orders (shift_id);

-- =========================================================
-- Funciones
-- =========================================================

-- Cada venta queda en la caja abierta. El bloqueo evita que una venta
-- entre justo mientras se cierra la caja.
create function public.cafe_assign_shift() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  select id into new.shift_id from public.cafe_shifts where closed_at is null for share;
  if new.shift_id is null then
    raise exception 'La caja está cerrada. Ábrela para poder vender.';
  end if;
  return new;
end
$$;

create trigger cafe_orders_assign_shift before insert on public.cafe_orders
  for each row execute function public.cafe_assign_shift();

-- Anular una venta en efectivo de una caja ya cerrada no cambia aquel cierre:
-- el dinero sale de la caja actual, así que se registra como retiro.
create function public.cafe_refund_closed_shift() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_open uuid;
begin
  if not exists (
    select 1 from public.cafe_shifts where id = new.shift_id and closed_at is not null
  ) then
    return new;
  end if;
  select id into v_open from public.cafe_shifts where closed_at is null for share;
  if v_open is null then
    raise exception 'Abre la caja para anular esta venta: el efectivo se devuelve de la caja actual.';
  end if;
  insert into public.cafe_cash_movements (shift_id, kind, amount, description, created_by_name)
  values (v_open, 'withdrawal', new.total, 'Devolución del pedido #' || new.number,
          coalesce(new.cancelled_by_name, 'Sistema'));
  return new;
end
$$;

create trigger cafe_orders_refund_closed_shift after update of status on public.cafe_orders
  for each row
  when (new.status = 'cancelled' and old.status <> 'cancelled'
    and new.payment_method = 'cash' and new.total > 0)
  execute function public.cafe_refund_closed_shift();

-- Uso interno: efectivo que debería haber en una caja
create function public.cafe_expected_cash(p_shift uuid) returns numeric
language sql stable security definer set search_path = ''
as $$
  select s.opening_cash
    + coalesce((select sum(total) from public.cafe_orders
        where shift_id = s.id and payment_method = 'cash' and status <> 'cancelled'), 0)
    + coalesce((select sum(case when kind = 'deposit' then amount else -amount end)
        from public.cafe_cash_movements where shift_id = s.id), 0)
  from public.cafe_shifts s where s.id = p_shift
$$;

-- Efectivo esperado de la caja abierta. Solo para el dueño: el barista
-- cuenta sin verlo, para que el conteo sea real.
create function public.cafe_open_shift_cash() returns numeric
language sql stable security definer set search_path = ''
as $$
  select public.cafe_expected_cash(id) from public.cafe_shifts
  where closed_at is null and public.cafe_role() = 'owner'
$$;

create function public.cafe_open_shift(p_opening_cash numeric) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.cafe_role() is null then
    raise exception 'No tienes acceso al café';
  end if;
  if p_opening_cash is null or p_opening_cash < 0 then
    raise exception 'Escribe con cuánto efectivo empieza la caja';
  end if;
  insert into public.cafe_shifts (opening_cash, opened_by_name)
  values (p_opening_cash, (select name from public.cafe_staff where user_id = auth.uid()))
  on conflict do nothing;
  if not found then
    raise exception 'La caja ya está abierta';
  end if;
end
$$;

create function public.cafe_add_movement(p_shift_id uuid, p_kind text, p_amount numeric, p_description text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.cafe_role() is null then
    raise exception 'No tienes acceso al café';
  end if;
  if p_kind is null or p_kind not in ('expense', 'withdrawal', 'deposit') then
    raise exception 'Tipo de movimiento inválido';
  end if;
  if p_amount is null or round(p_amount, 2) <= 0 then
    raise exception 'El monto debe ser mayor que cero';
  end if;
  if coalesce(trim(p_description), '') = '' then
    raise exception 'Escribe el motivo del movimiento';
  end if;
  perform 1 from public.cafe_shifts where id = p_shift_id and closed_at is null for share;
  if not found then
    raise exception 'Esta caja ya se cerró. Actualiza la pantalla.';
  end if;
  insert into public.cafe_cash_movements (shift_id, kind, amount, description, created_by_name)
  values (p_shift_id, p_kind, p_amount, trim(left(p_description, 200)),
          (select name from public.cafe_staff where user_id = auth.uid()));
end
$$;

create function public.cafe_close_shift(p_shift_id uuid, p_counted_cash numeric, p_note text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.cafe_role() is null then
    raise exception 'No tienes acceso al café';
  end if;
  if p_counted_cash is null or p_counted_cash < 0 then
    raise exception 'Escribe cuánto efectivo contaste';
  end if;
  -- Espera a las ventas que se estén guardando antes de calcular
  perform 1 from public.cafe_shifts where id = p_shift_id and closed_at is null for update;
  if not found then
    raise exception 'Esta caja ya se cerró. Actualiza la pantalla.';
  end if;
  update public.cafe_shifts
  set closed_at = now(), counted_cash = p_counted_cash,
      expected_cash = public.cafe_expected_cash(p_shift_id),
      closed_by_name = (select name from public.cafe_staff where user_id = auth.uid()),
      note = nullif(trim(left(p_note, 300)), '')
  where id = p_shift_id;
end
$$;

-- Reporte entre dos fechas de Guatemala, ambas incluidas
create function public.cafe_report(p_from date, p_to date) returns jsonb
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
      select id, total, created_at at time zone 'America/Guatemala' as local_time
      from public.cafe_orders
      where created_at >= v_start and created_at < v_end and status <> 'cancelled'
    )
    select jsonb_build_object(
      'orders', (select count(*) from sales),
      'total', (select coalesce(sum(total), 0) from sales),
      'expenses', (select coalesce(sum(amount), 0) from public.cafe_cash_movements
        where kind = 'expense' and created_at >= v_start and created_at < v_end),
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

alter table public.cafe_shifts enable row level security;
alter table public.cafe_cash_movements enable row level security;

revoke all on public.cafe_shifts, public.cafe_cash_movements from anon, authenticated;
grant select on public.cafe_shifts, public.cafe_cash_movements to authenticated;
grant all on public.cafe_shifts, public.cafe_cash_movements to service_role;

revoke execute on function public.cafe_assign_shift(), public.cafe_refund_closed_shift(),
  public.cafe_expected_cash(uuid), public.cafe_open_shift_cash(), public.cafe_open_shift(numeric),
  public.cafe_add_movement(uuid, text, numeric, text),
  public.cafe_close_shift(uuid, numeric, text), public.cafe_report(date, date)
  from public, anon, authenticated;
grant execute on function public.cafe_open_shift_cash(), public.cafe_open_shift(numeric),
  public.cafe_add_movement(uuid, text, numeric, text),
  public.cafe_close_shift(uuid, numeric, text), public.cafe_report(date, date)
  to authenticated;

-- El barista ve la caja abierta y las cerradas hoy; el dueño, todas.
create policy "Cajas visibles según el rol" on public.cafe_shifts
  for select to authenticated using (
    (select public.cafe_role()) = 'owner'
    or (
      (select public.cafe_role()) = 'barista'
      and (closed_at is null or closed_at >= (select public.cafe_today_start()))
    )
  );

create policy "Movimientos visibles si la caja lo es" on public.cafe_cash_movements
  for select to authenticated using (
    exists (select 1 from public.cafe_shifts s where s.id = shift_id)
  );

commit;
