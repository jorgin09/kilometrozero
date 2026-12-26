-- =========================================================
-- Carreras virtuales KM0: eventos, inscripciones y pagos por
-- transferencia (fase 1)
-- Ejecutar una sola vez, completo, DESPUÉS de schema-cafe.sql, en:
--   Supabase Dashboard -> SQL Editor
-- No modifica las tablas de la tienda ni las del café. El dueño del café
-- (cafe_role() = 'owner') es quien administra las carreras.
-- =========================================================

begin;

create table public.race_events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) between 1 and 120),
  description text not null default '',
  -- single: un solo intento contra el reloj. challenge: reto acumulativo.
  kind text not null check (kind in ('single', 'challenge')),
  status text not null default 'draft' check (status in ('draft', 'open', 'closed')),
  starts_on date not null,
  ends_on date not null,
  registration_ends_on date not null,
  distances_km numeric(6,2)[] not null default '{}', -- solo single
  goal_km numeric(7,2) check (goal_km > 0),          -- solo challenge
  goal_elevation_m int check (goal_elevation_m > 0), -- solo challenge
  digital_price numeric(10,2) check (digital_price > 0), -- null: no se ofrece
  kit_price numeric(10,2) check (kit_price > 0),         -- null: no se ofrece
  kit_sizes text[] not null default '{}', -- vacío: el kit no lleva talla
  shipping_price numeric(10,2) check (shipping_price >= 0), -- null: sin envíos
  created_at timestamptz not null default now(),
  check (starts_on <= ends_on and registration_ends_on <= ends_on),
  check (digital_price is not null or kit_price is not null),
  check (
    (kind = 'single' and cardinality(distances_km) > 0 and 0 < all (distances_km)
      and goal_km is null and goal_elevation_m is null)
    or (kind = 'challenge' and cardinality(distances_km) = 0
      and (goal_km is not null or goal_elevation_m is not null))
  )
);

-- Una sola fila: a qué cuenta se transfiere.
create table public.race_settings (
  id boolean primary key default true check (id),
  payment_instructions text not null default ''
);
insert into public.race_settings default values;

-- El nombre, el correo y el total se copian al inscribirse, para que
-- cambiar el evento o la cuenta no altere las inscripciones anteriores.
create table public.race_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.race_events(id),
  user_id uuid references auth.users(id) on delete set null,
  runner_name text not null check (length(trim(runner_name)) between 1 and 80),
  email text not null,
  phone text not null check (length(trim(phone)) between 8 and 30),
  distance_km numeric(6,2), -- null en los retos
  modality text not null check (modality in ('digital', 'kit')),
  kit_size text,
  delivery text check (delivery in ('pickup', 'shipping')), -- null en digital
  address text,
  total numeric(10,2) not null check (total > 0),
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment', 'in_review', 'confirmed', 'rejected', 'cancelled')),
  bib int, -- dorsal; se asigna al confirmar el pago
  receipt_path text,
  receipt_at timestamptz,
  review_note text,
  reviewed_by_name text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (event_id, bib)
);

-- Una inscripción por cuenta y evento; las anuladas no cuentan.
create unique index race_registrations_active_idx
  on public.race_registrations (event_id, user_id) where status <> 'cancelled';
create index race_registrations_user_idx on public.race_registrations (user_id);

-- =========================================================
-- Funciones
-- =========================================================

create function public.race_today() returns date
language sql stable set search_path = ''
as $$ select (now() at time zone 'America/Guatemala')::date $$;

-- Inscribe al usuario actual. El total sale siempre de la base de datos;
-- p_expected_total es lo que vio el corredor: si no coincide, no se inscribe.
create function public.race_register(
  p_event_id uuid,
  p_runner_name text,
  p_phone text,
  p_distance_km numeric,
  p_modality text,
  p_kit_size text,
  p_delivery text,
  p_address text,
  p_expected_total numeric
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text;
  v_event public.race_events;
  v_total numeric;
  v_kit boolean := p_modality is not distinct from 'kit';
  v_shipping boolean := v_kit and p_delivery is not distinct from 'shipping';
  v_address text := nullif(trim(left(p_address, 300)), '');
  v_id uuid;
begin
  select email into v_email from auth.users where id = auth.uid();
  if v_email is null then
    raise exception 'Inicia sesión para inscribirte';
  end if;

  select * into v_event from public.race_events where id = p_event_id for share;
  if not found or v_event.status <> 'open'
    or v_event.registration_ends_on < public.race_today() then
    raise exception 'Las inscripciones de esta carrera están cerradas';
  end if;

  if length(trim(coalesce(p_runner_name, ''))) not between 1 and 80 then
    raise exception 'Escribe tu nombre completo';
  end if;
  if length(trim(coalesce(p_phone, ''))) not between 8 and 30 then
    raise exception 'Escribe un teléfono válido';
  end if;
  if v_event.kind = 'single'
    and (p_distance_km is null or p_distance_km <> all (v_event.distances_km)) then
    raise exception 'Elige una distancia';
  end if;
  if p_modality is null or p_modality not in ('digital', 'kit') then
    raise exception 'Elige una modalidad';
  end if;

  v_total := case when v_kit then v_event.kit_price else v_event.digital_price end;
  if v_total is null then
    raise exception 'Esa modalidad no está disponible';
  end if;

  if v_kit then
    if cardinality(v_event.kit_sizes) > 0
      and (p_kit_size is null or p_kit_size <> all (v_event.kit_sizes)) then
      raise exception 'Elige una talla';
    end if;
    if p_delivery is null or p_delivery not in ('pickup', 'shipping') then
      raise exception 'Elige cómo recibir tu kit';
    end if;
    if v_shipping then
      if v_event.shipping_price is null then
        raise exception 'Esta carrera no tiene envíos';
      end if;
      if v_address is null then
        raise exception 'Escribe la dirección de envío';
      end if;
      v_total := v_total + v_event.shipping_price;
    end if;
  end if;

  if v_total is distinct from p_expected_total then
    raise exception 'El precio cambió. Actualiza la página y revisa el nuevo total.';
  end if;

  insert into public.race_registrations
    (event_id, user_id, runner_name, email, phone, distance_km, modality,
     kit_size, delivery, address, total)
  values
    (v_event.id, auth.uid(), trim(p_runner_name), v_email, trim(p_phone),
     case when v_event.kind = 'single' then p_distance_km end, p_modality,
     case when v_kit and cardinality(v_event.kit_sizes) > 0 then p_kit_size end,
     case when v_kit then p_delivery end,
     case when v_shipping then v_address end, v_total)
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Ya estás inscrito en esta carrera';
end
$$;

-- El corredor envía (o reemplaza) la foto de su boleta.
create function public.race_submit_receipt(p_id uuid, p_path text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_path is null or p_path !~ ('^' || p_id || '/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$') then
    raise exception 'Archivo inválido';
  end if;
  update public.race_registrations
  set receipt_path = p_path, receipt_at = now(), status = 'in_review', review_note = null
  where id = p_id and user_id = auth.uid()
    and status in ('awaiting_payment', 'in_review', 'rejected');
  if not found then
    raise exception 'Esta inscripción ya no espera una boleta';
  end if;
end
$$;

-- El corredor solo puede anular mientras no haya un pago en revisión o confirmado.
create function public.race_cancel_registration(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.race_registrations set status = 'cancelled'
  where id = p_id and user_id = auth.uid() and status in ('awaiting_payment', 'rejected');
  if not found then
    raise exception 'Esta inscripción ya no se puede anular desde aquí';
  end if;
end
$$;

-- El dueño confirma o rechaza el pago, o anula la inscripción.
create function public.race_review_registration(
  p_id uuid,
  p_status text,
  p_note text,
  p_receipt_path text -- la boleta que vio el dueño
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_reg public.race_registrations;
  v_note text := nullif(trim(left(p_note, 300)), '');
begin
  if public.cafe_role() is distinct from 'owner' then
    raise exception 'Solo el dueño puede revisar pagos';
  end if;

  -- Bloquear el evento evita repetir un dorsal
  perform 1 from public.race_events e
  where e.id = (select event_id from public.race_registrations where id = p_id)
  for no key update;
  select * into v_reg from public.race_registrations where id = p_id for update;
  if not found then
    raise exception 'La inscripción no existe';
  end if;
  if v_reg.receipt_path is distinct from p_receipt_path then
    raise exception 'El corredor envió otra boleta. Revísala antes de continuar.';
  end if;

  if p_status = 'confirmed' and v_reg.status in ('awaiting_payment', 'in_review', 'rejected') then
    v_reg.bib := coalesce(
      v_reg.bib,
      (select coalesce(max(bib), 0) + 1 from public.race_registrations
        where event_id = v_reg.event_id)
    );
  elsif p_status = 'rejected' and v_reg.status = 'in_review' then
    if v_note is null then
      raise exception 'Escribe el motivo para que el corredor sepa qué corregir';
    end if;
  elsif p_status is distinct from 'cancelled' or v_reg.status = 'cancelled' then
    raise exception 'La inscripción ya cambió de estado. Actualiza la pantalla.';
  end if;

  update public.race_registrations
  set status = p_status, bib = v_reg.bib, review_note = v_note, reviewed_at = now(),
      reviewed_by_name = (select name from public.cafe_staff where user_id = auth.uid())
  where id = p_id;
end
$$;

-- =========================================================
-- Permisos y Row Level Security
-- =========================================================

alter table public.race_events enable row level security;
alter table public.race_settings enable row level security;
alter table public.race_registrations enable row level security;

revoke all on public.race_events, public.race_settings, public.race_registrations
  from anon, authenticated;
grant select on public.race_events to anon, authenticated;
grant insert, update, delete on public.race_events to authenticated;
grant select, update on public.race_settings to authenticated;
grant select on public.race_registrations to authenticated;
grant all on public.race_events, public.race_settings, public.race_registrations
  to service_role;

revoke execute on function public.race_today(),
  public.race_register(uuid, text, text, numeric, text, text, text, text, numeric),
  public.race_submit_receipt(uuid, text),
  public.race_cancel_registration(uuid),
  public.race_review_registration(uuid, text, text, text) from public, anon;
grant execute on function public.race_today(),
  public.race_register(uuid, text, text, numeric, text, text, text, text, numeric),
  public.race_submit_receipt(uuid, text),
  public.race_cancel_registration(uuid),
  public.race_review_registration(uuid, text, text, text) to authenticated;

create policy "Eventos publicados visibles para todos" on public.race_events
  for select to anon, authenticated using (status <> 'draft');
create policy "El dueño administra los eventos" on public.race_events
  for all to authenticated using ((select public.cafe_role()) = 'owner')
  with check ((select public.cafe_role()) = 'owner');

create policy "Los corredores ven a qué cuenta pagar" on public.race_settings
  for select to authenticated using (true);
create policy "El dueño cambia la cuenta" on public.race_settings
  for update to authenticated using ((select public.cafe_role()) = 'owner')
  with check ((select public.cafe_role()) = 'owner');

-- Las inscripciones solo se escriben con las funciones de arriba.
create policy "Cada quien ve sus inscripciones; el dueño, todas"
  on public.race_registrations for select to authenticated
  using (user_id = (select auth.uid()) or (select public.cafe_role()) = 'owner');

-- Boletas: archivos privados. No hay políticas en storage.objects a propósito:
-- se suben y se ven solo con enlaces temporales que crea el servidor.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('race-receipts', 'race-receipts', false, 10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

commit;
