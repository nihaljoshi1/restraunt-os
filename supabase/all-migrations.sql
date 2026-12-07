-- Enums
create type staff_role as enum ('owner', 'kitchen', 'waiter');
create type session_status as enum ('open', 'paying', 'closed');
create type order_status as enum ('placed', 'accepted', 'preparing', 'ready', 'served', 'cancelled');
create type item_status as enum ('pending', 'preparing', 'ready', 'served', 'cancelled');
create type call_status as enum ('open', 'attending', 'resolved');
create type payment_method as enum ('upi', 'cash');
create type payment_status as enum ('pending', 'confirmed');
create type allergen_level as enum ('contains', 'may_contain');

-- Staff
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role staff_role not null,
  created_at timestamptz not null default now()
);

-- Menu
create table categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table allergens (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null
);

create table menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories(id) on delete restrict,
  name text not null,
  slug text not null unique,
  description text not null default '',
  price_paise integer not null check (price_paise >= 0),
  image_url text,
  ingredients text[] not null default '{}',
  is_veg boolean not null default true,
  allergens_confirmed boolean not null default false, -- false = UI shows "ask staff", never "safe"
  is_available boolean not null default true,         -- out-of-stock toggle
  is_active boolean not null default true,            -- hidden from menu entirely
  prep_minutes integer not null default 15 check (prep_minutes > 0),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index on menu_items (category_id);

create table menu_item_allergens (
  menu_item_id uuid not null references menu_items(id) on delete cascade,
  allergen_id uuid not null references allergens(id) on delete restrict,
  level allergen_level not null default 'contains',
  primary key (menu_item_id, allergen_id)
);

-- Floor
create table dining_tables (
  id uuid primary key default gen_random_uuid(),
  table_number int not null unique check (table_number > 0),
  label text,
  qr_version int not null default 1, -- bump to invalidate old printed QRs
  is_active boolean not null default true
);

create table table_sessions (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references dining_tables(id) on delete restrict,
  status session_status not null default 'open',
  opened_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '4 hours'),
  closed_at timestamptz,
  closed_by uuid references profiles(id)
);
create unique index one_active_session_per_table
  on table_sessions (table_id) where status in ('open', 'paying');

-- Orders
create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number integer generated always as identity,
  session_id uuid not null references table_sessions(id) on delete restrict,
  status order_status not null default 'placed',
  notes text,
  placed_at timestamptz not null default now(),
  accepted_at timestamptz,
  ready_at timestamptz,
  served_at timestamptz,
  cancelled_at timestamptz
);
create index on orders (session_id);
create index on orders (status, placed_at);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  menu_item_id uuid not null references menu_items(id) on delete restrict,
  name_snapshot text not null,                 -- price and name frozen at order time
  price_paise_snapshot integer not null check (price_paise_snapshot >= 0),
  quantity integer not null check (quantity > 0),
  notes text,
  status item_status not null default 'pending'
);
create index on order_items (order_id);

-- Waiter calls
create table waiter_calls (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references table_sessions(id) on delete cascade,
  table_id uuid not null references dining_tables(id),
  status call_status not null default 'open',
  created_at timestamptz not null default now(),
  attended_at timestamptz,
  attended_by uuid references profiles(id),
  resolved_at timestamptz
);
create unique index one_active_call_per_session
  on waiter_calls (session_id) where status in ('open', 'attending');

-- Payments (Option A: staff confirm manually)
create table payments (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references table_sessions(id) on delete restrict,
  method payment_method not null,
  amount_paise integer not null check (amount_paise > 0),
  status payment_status not null default 'pending',
  reference text,
  confirmed_by uuid references profiles(id),
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on payments (session_id);

-- Role helpers
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid());
$$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'owner');
$$;

-- Row level security
alter table profiles enable row level security;
alter table categories enable row level security;
alter table allergens enable row level security;
alter table menu_items enable row level security;
alter table menu_item_allergens enable row level security;
alter table dining_tables enable row level security;
alter table table_sessions enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table waiter_calls enable row level security;
alter table payments enable row level security;

-- Public menu reads
create policy "public read categories" on categories for select using (is_active);
create policy "public read menu items" on menu_items for select using (is_active);
create policy "public read allergens" on allergens for select using (true);
create policy "public read item allergens" on menu_item_allergens for select using (true);

-- Owner manages menu and tables
create policy "owner manage categories" on categories for all using (public.is_owner()) with check (public.is_owner());
create policy "owner manage menu items" on menu_items for all using (public.is_owner()) with check (public.is_owner());
create policy "owner manage allergens" on allergens for all using (public.is_owner()) with check (public.is_owner());
create policy "owner manage item allergens" on menu_item_allergens for all using (public.is_owner()) with check (public.is_owner());
create policy "owner manage tables" on dining_tables for all using (public.is_owner()) with check (public.is_owner());

-- Staff read-only on operations (all writes go through server code with the service role)
create policy "staff read tables" on dining_tables for select using (public.is_staff());
create policy "staff read sessions" on table_sessions for select using (public.is_staff());
create policy "staff read orders" on orders for select using (public.is_staff());
create policy "staff read order items" on order_items for select using (public.is_staff());
create policy "staff read waiter calls" on waiter_calls for select using (public.is_staff());
create policy "staff read payments" on payments for select using (public.is_staff());

-- Profiles
create policy "read own profile" on profiles for select using (id = auth.uid());
create policy "owner read all profiles" on profiles for select using (public.is_owner());

-- Realtime (respects the staff read policies above)
alter publication supabase_realtime add table public.orders, public.order_items, public.waiter_calls;
alter table orders add column client_request_id text;

create unique index orders_session_request_unique
  on orders (session_id, client_request_id)
  where client_request_id is not null;

create or replace function public.place_order(
  p_session_id uuid,
  p_client_request_id text,
  p_order_note text,
  p_items jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session table_sessions%rowtype;
  v_existing orders%rowtype;
  v_order_id uuid;
  v_order_number integer;
  v_unavailable text[];
  v_pending integer;
  v_recent integer;
  v_total integer;
begin
  -- 1. Shape checks
  if p_client_request_id is null
     or length(p_client_request_id) not between 8 and 64 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;

  if p_items is null
     or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) not between 1 and 30 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items) as x(menu_item_id uuid, quantity int, note text)
    where x.menu_item_id is null
       or x.quantity is null
       or x.quantity < 1
       or x.quantity > 20
  ) then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;

  if (
    select sum(x.quantity)
    from jsonb_to_recordset(p_items) as x(menu_item_id uuid, quantity int, note text)
  ) > 60 then
    return jsonb_build_object('ok', false, 'code', 'TOO_LARGE');
  end if;

  -- 2. Lock the session so concurrent orders for it run one at a time
  select * into v_session
  from table_sessions
  where id = p_session_id
  for update;

  if not found
     or v_session.status = 'closed'
     or v_session.expires_at <= now() then
    return jsonb_build_object('ok', false, 'code', 'SESSION_INVALID');
  end if;

  -- 3. Idempotency: the same request id returns the order that already exists
  select * into v_existing
  from orders
  where session_id = p_session_id
    and client_request_id = p_client_request_id;

  if found then
    select coalesce(sum(price_paise_snapshot * quantity), 0) into v_total
    from order_items
    where order_id = v_existing.id;

    return jsonb_build_object(
      'ok', true,
      'order_id', v_existing.id,
      'order_number', v_existing.order_number,
      'total_paise', v_total,
      'duplicate', true
    );
  end if;

  if v_session.status = 'paying' then
    return jsonb_build_object('ok', false, 'code', 'BILL_REQUESTED');
  end if;

  -- 4. Abuse limits
  select count(*) into v_pending
  from orders
  where session_id = p_session_id and status = 'placed';

  if v_pending >= 3 then
    return jsonb_build_object('ok', false, 'code', 'TOO_MANY_PENDING');
  end if;

  select count(*) into v_recent
  from orders
  where session_id = p_session_id
    and placed_at > now() - interval '10 minutes';

  if v_recent >= 8 then
    return jsonb_build_object('ok', false, 'code', 'RATE_LIMITED');
  end if;

  -- 5. Availability: every item must exist, be active and be in stock
  select array_agg(distinct coalesce(m.name, 'Unknown item'))
  into v_unavailable
  from jsonb_to_recordset(p_items) as x(menu_item_id uuid, quantity int, note text)
  left join menu_items m on m.id = x.menu_item_id
  where m.id is null or not m.is_active or not m.is_available;

  if v_unavailable is not null then
    return jsonb_build_object(
      'ok', false,
      'code', 'ITEM_UNAVAILABLE',
      'items', to_jsonb(v_unavailable)
    );
  end if;

  -- 6. Create the order. Names and prices are read from menu_items here.
  insert into orders (session_id, notes, client_request_id)
  values (
    p_session_id,
    nullif(left(trim(coalesce(p_order_note, '')), 280), ''),
    p_client_request_id
  )
  returning id, order_number into v_order_id, v_order_number;

  insert into order_items
    (order_id, menu_item_id, name_snapshot, price_paise_snapshot, quantity, notes)
  select
    v_order_id,
    m.id,
    m.name,
    m.price_paise,
    x.quantity,
    nullif(left(trim(coalesce(x.note, '')), 140), '')
  from jsonb_to_recordset(p_items) as x(menu_item_id uuid, quantity int, note text)
  join menu_items m on m.id = x.menu_item_id;

  select coalesce(sum(price_paise_snapshot * quantity), 0) into v_total
  from order_items
  where order_id = v_order_id;

  update table_sessions
  set expires_at = greatest(expires_at, now() + interval '4 hours')
  where id = p_session_id;

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order_id,
    'order_number', v_order_number,
    'total_paise', v_total
  );
end;
$$;

revoke execute on function public.place_order(uuid, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.place_order(uuid, text, text, jsonb)
  to service_role;
create or replace function public.cancel_order(
  p_session_id uuid,
  p_order_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  update orders
  set status = 'cancelled', cancelled_at = now()
  where id = p_order_id
    and session_id = p_session_id
    and status = 'placed'
  returning id into v_id;

  if v_id is null then
    return jsonb_build_object('ok', false, 'code', 'NOT_CANCELLABLE');
  end if;

  update order_items set status = 'cancelled' where order_id = v_id;

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.cancel_order(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.cancel_order(uuid, uuid)
  to service_role;

notify pgrst, 'reload schema';
create or replace function public.staff_transition_order(
  p_order_id uuid,
  p_action text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_from order_status[];
  v_to order_status;
  v_id uuid;
begin
  case p_action
    when 'accept' then
      v_from := array['placed']::order_status[];
      v_to := 'preparing';
    when 'ready' then
      v_from := array['accepted', 'preparing']::order_status[];
      v_to := 'ready';
    when 'served' then
      v_from := array['ready']::order_status[];
      v_to := 'served';
    when 'cancel' then
      v_from := array['placed', 'accepted', 'preparing']::order_status[];
      v_to := 'cancelled';
    else
      return jsonb_build_object('ok', false, 'code', 'INVALID_ACTION');
  end case;

  update orders
  set status = v_to,
      accepted_at  = case when p_action = 'accept' then now() else accepted_at end,
      ready_at     = case when p_action = 'ready' then now() else ready_at end,
      served_at    = case when p_action = 'served' then now() else served_at end,
      cancelled_at = case when p_action = 'cancel' then now() else cancelled_at end
  where id = p_order_id
    and status = any (v_from)
  returning id into v_id;

  if v_id is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'STALE',
      'status', (select status from orders where id = p_order_id)
    );
  end if;

  update order_items
  set status = case v_to
    when 'preparing' then 'preparing'::item_status
    when 'ready' then 'ready'::item_status
    when 'served' then 'served'::item_status
    when 'cancelled' then 'cancelled'::item_status
  end
  where order_id = v_id
    and status <> 'cancelled';

  return jsonb_build_object('ok', true, 'status', v_to);
end;
$$;

revoke execute on function public.staff_transition_order(uuid, text)
  from public, anon, authenticated;
grant execute on function public.staff_transition_order(uuid, text)
  to service_role;

notify pgrst, 'reload schema';
create or replace function public.call_waiter(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session table_sessions%rowtype;
  v_active waiter_calls%rowtype;
  v_last timestamptz;
  v_count integer;
begin
  select * into v_session
  from table_sessions
  where id = p_session_id
  for update;

  if not found
     or v_session.status = 'closed'
     or v_session.expires_at <= now() then
    return jsonb_build_object('ok', false, 'code', 'SESSION_INVALID');
  end if;

  -- Already calling: same answer, no second row
  select * into v_active
  from waiter_calls
  where session_id = p_session_id
    and status in ('open', 'attending')
  limit 1;

  if found then
    return jsonb_build_object('ok', true, 'status', v_active.status, 'duplicate', true);
  end if;

  -- Cooldown: 60 seconds since the last call was made
  select max(created_at) into v_last
  from waiter_calls
  where session_id = p_session_id;

  if v_last is not null and v_last > now() - interval '60 seconds' then
    return jsonb_build_object(
      'ok', false,
      'code', 'COOLDOWN',
      'retry_after',
      ceil(extract(epoch from (v_last + interval '60 seconds' - now())))::int
    );
  end if;

  -- Hourly cap
  select count(*) into v_count
  from waiter_calls
  where session_id = p_session_id
    and created_at > now() - interval '1 hour';

  if v_count >= 8 then
    return jsonb_build_object('ok', false, 'code', 'RATE_LIMITED');
  end if;

  insert into waiter_calls (session_id, table_id)
  values (p_session_id, v_session.table_id);

  return jsonb_build_object('ok', true, 'status', 'open');
end;
$$;

create or replace function public.staff_transition_call(
  p_call_id uuid,
  p_action text,
  p_staff_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_action = 'attend' then
    update waiter_calls
    set status = 'attending',
        attended_by = p_staff_id,
        attended_at = now()
    where id = p_call_id
      and status = 'open'
    returning id into v_id;

  elsif p_action = 'resolve' then
    update waiter_calls
    set status = 'resolved',
        resolved_at = now(),
        attended_by = coalesce(attended_by, p_staff_id),
        attended_at = coalesce(attended_at, now())
    where id = p_call_id
      and status in ('open', 'attending')
    returning id into v_id;

  else
    return jsonb_build_object('ok', false, 'code', 'INVALID_ACTION');
  end if;

  if v_id is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'STALE',
      'status', (select status from waiter_calls where id = p_call_id)
    );
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.call_waiter(uuid)
  from public, anon, authenticated;
grant execute on function public.call_waiter(uuid) to service_role;

revoke execute on function public.staff_transition_call(uuid, text, uuid)
  from public, anon, authenticated;
grant execute on function public.staff_transition_call(uuid, text, uuid) to service_role;

notify pgrst, 'reload schema';
-- Settings (single row)
create table if not exists settings (
  id integer primary key default 1 check (id = 1),
  gst_percent numeric(5,2) not null default 5
    check (gst_percent >= 0 and gst_percent <= 40),
  upi_vpa text not null default 'demo@upi',
  upi_payee_name text not null default 'Ember & Oak'
);
insert into settings (id) values (1) on conflict do nothing;

alter table settings enable row level security;
create policy "owner manage settings" on settings
  for all using (public.is_owner()) with check (public.is_owner());

-- At most one pending and one confirmed payment per session
create unique index if not exists one_pending_payment_per_session
  on payments (session_id) where status = 'pending';
create unique index if not exists one_confirmed_payment_per_session
  on payments (session_id) where status = 'confirmed';

-- The single source of truth for bill totals
create or replace function public.compute_bill(p_session_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_subtotal integer;
  v_gst numeric;
  v_tax integer;
begin
  select coalesce(sum(i.price_paise_snapshot * i.quantity), 0)::int
  into v_subtotal
  from orders o
  join order_items i on i.order_id = o.id
  where o.session_id = p_session_id
    and o.status <> 'cancelled'
    and i.status <> 'cancelled';

  select gst_percent into v_gst from settings where id = 1;
  v_tax := round(v_subtotal * coalesce(v_gst, 0) / 100)::int;

  return jsonb_build_object(
    'subtotal_paise', v_subtotal,
    'tax_paise', v_tax,
    'total_paise', v_subtotal + v_tax,
    'gst_percent', coalesce(v_gst, 0)
  );
end;
$$;

-- Customer: ask for the bill (session open -> paying)
create or replace function public.request_bill(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session table_sessions%rowtype;
  v_open integer;
  v_bill jsonb;
begin
  select * into v_session from table_sessions where id = p_session_id for update;

  if not found
     or v_session.status = 'closed'
     or v_session.expires_at <= now() then
    return jsonb_build_object('ok', false, 'code', 'SESSION_INVALID');
  end if;

  if v_session.status = 'paying' then
    return jsonb_build_object('ok', true, 'already', true);
  end if;

  select count(*) into v_open
  from orders
  where session_id = p_session_id
    and status in ('placed', 'accepted', 'preparing');

  if v_open > 0 then
    return jsonb_build_object('ok', false, 'code', 'ORDERS_IN_PROGRESS');
  end if;

  v_bill := public.compute_bill(p_session_id);
  if (v_bill ->> 'total_paise')::int <= 0 then
    return jsonb_build_object('ok', false, 'code', 'NOTHING_TO_PAY');
  end if;

  update table_sessions
  set status = 'paying',
      expires_at = greatest(expires_at, now() + interval '4 hours')
  where id = p_session_id;

  return jsonb_build_object('ok', true);
end;
$$;

-- Customer: changed their mind, back to ordering (only before any payment)
create or replace function public.reopen_ordering(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session table_sessions%rowtype;
begin
  select * into v_session from table_sessions where id = p_session_id for update;

  if not found
     or v_session.status = 'closed'
     or v_session.expires_at <= now() then
    return jsonb_build_object('ok', false, 'code', 'SESSION_INVALID');
  end if;

  if v_session.status = 'open' then
    return jsonb_build_object('ok', true);
  end if;

  if exists (select 1 from payments where session_id = p_session_id) then
    return jsonb_build_object('ok', false, 'code', 'ALREADY_SUBMITTED');
  end if;

  update table_sessions set status = 'open' where id = p_session_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- Customer: "I have paid" or "pay with cash" (records a PENDING payment only)
create or replace function public.submit_payment(p_session_id uuid, p_method text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session table_sessions%rowtype;
  v_bill jsonb;
  v_amount integer;
  v_pending payments%rowtype;
begin
  if p_method is null or p_method not in ('upi', 'cash') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;

  select * into v_session from table_sessions where id = p_session_id for update;

  if not found
     or v_session.status = 'closed'
     or v_session.expires_at <= now() then
    return jsonb_build_object('ok', false, 'code', 'SESSION_INVALID');
  end if;

  if v_session.status <> 'paying' then
    return jsonb_build_object('ok', false, 'code', 'NOT_PAYING');
  end if;

  if exists (
    select 1 from payments where session_id = p_session_id and status = 'confirmed'
  ) then
    return jsonb_build_object('ok', false, 'code', 'ALREADY_PAID');
  end if;

  v_bill := public.compute_bill(p_session_id);
  v_amount := (v_bill ->> 'total_paise')::int;
  if v_amount <= 0 then
    return jsonb_build_object('ok', false, 'code', 'NOTHING_TO_PAY');
  end if;

  select * into v_pending
  from payments
  where session_id = p_session_id and status = 'pending';

  if found then
    update payments
    set method = p_method::payment_method, amount_paise = v_amount
    where id = v_pending.id;
  else
    insert into payments (session_id, method, amount_paise)
    values (p_session_id, p_method::payment_method, v_amount);
  end if;

  return jsonb_build_object('ok', true, 'method', p_method, 'amount_paise', v_amount);
end;
$$;

-- Staff: payment received. Confirms the payment and closes the session.
create or replace function public.staff_confirm_payment(
  p_session_id uuid,
  p_method text,
  p_staff_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session table_sessions%rowtype;
  v_bill jsonb;
  v_amount integer;
  v_pending payments%rowtype;
begin
  select * into v_session from table_sessions where id = p_session_id for update;

  if not found or v_session.status <> 'paying' then
    return jsonb_build_object('ok', false, 'code', 'NOT_PAYING');
  end if;

  v_bill := public.compute_bill(p_session_id);
  v_amount := (v_bill ->> 'total_paise')::int;
  if v_amount <= 0 then
    return jsonb_build_object('ok', false, 'code', 'NOTHING_TO_PAY');
  end if;

  select * into v_pending
  from payments
  where session_id = p_session_id and status = 'pending';

  if found then
    update payments
    set status = 'confirmed',
        amount_paise = v_amount,
        confirmed_by = p_staff_id,
        confirmed_at = now()
    where id = v_pending.id;
  else
    if p_method is null or p_method not in ('upi', 'cash') then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
    end if;

    insert into payments
      (session_id, method, amount_paise, status, confirmed_by, confirmed_at)
    values
      (p_session_id, p_method::payment_method, v_amount, 'confirmed', p_staff_id, now());
  end if;

  update table_sessions
  set status = 'closed', closed_at = now(), closed_by = p_staff_id
  where id = p_session_id;

  update waiter_calls
  set status = 'resolved', resolved_at = now()
  where session_id = p_session_id and status in ('open', 'attending');

  return jsonb_build_object('ok', true, 'total_paise', v_amount);
end;
$$;

-- Staff: customer said "paid" but nothing arrived
create or replace function public.staff_reject_payment(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  delete from payments
  where session_id = p_session_id and status = 'pending'
  returning id into v_id;

  if v_id is null then
    return jsonb_build_object('ok', false, 'code', 'STALE');
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

-- Only the server (service role) may call any of these
revoke execute on function public.compute_bill(uuid) from public, anon, authenticated;
grant execute on function public.compute_bill(uuid) to service_role;

revoke execute on function public.request_bill(uuid) from public, anon, authenticated;
grant execute on function public.request_bill(uuid) to service_role;

revoke execute on function public.reopen_ordering(uuid) from public, anon, authenticated;
grant execute on function public.reopen_ordering(uuid) to service_role;

revoke execute on function public.submit_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.submit_payment(uuid, text) to service_role;

revoke execute on function public.staff_confirm_payment(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.staff_confirm_payment(uuid, text, uuid) to service_role;

revoke execute on function public.staff_reject_payment(uuid) from public, anon, authenticated;
grant execute on function public.staff_reject_payment(uuid) to service_role;

-- Waiter screen listens for bill requests and payments
alter publication supabase_realtime add table public.table_sessions, public.payments;

notify pgrst, 'reload schema';
alter table settings
  add column if not exists payment_mode text not null default 'manual'
  check (payment_mode in ('manual', 'demo'));

alter table payments add column if not exists provider text not null default 'manual';
alter table payments add column if not exists provider_ref text;

create or replace function public.demo_gateway_pay(p_session_id uuid, p_ref text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mode text;
  v_session table_sessions%rowtype;
  v_existing payments%rowtype;
  v_pending payments%rowtype;
  v_amount integer;
begin
  if p_ref is null or length(p_ref) not between 8 and 64 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;

  -- The demo gateway only works when the owner has switched demo mode on
  select payment_mode into v_mode from settings where id = 1;
  if v_mode is distinct from 'demo' then
    return jsonb_build_object('ok', false, 'code', 'MODE_DISABLED');
  end if;

  select * into v_session from table_sessions where id = p_session_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'SESSION_INVALID');
  end if;

  -- Idempotent: a second tap returns the payment that already exists
  select * into v_existing
  from payments
  where session_id = p_session_id and status = 'confirmed';

  if found then
    return jsonb_build_object(
      'ok', true,
      'duplicate', true,
      'reference', v_existing.provider_ref,
      'amount_paise', v_existing.amount_paise
    );
  end if;

  if v_session.status <> 'paying' then
    return jsonb_build_object('ok', false, 'code', 'NOT_PAYING');
  end if;

  v_amount := (public.compute_bill(p_session_id) ->> 'total_paise')::int;
  if v_amount <= 0 then
    return jsonb_build_object('ok', false, 'code', 'NOTHING_TO_PAY');
  end if;

  select * into v_pending
  from payments
  where session_id = p_session_id and status = 'pending';

  if found then
    update payments
    set status = 'confirmed',
        method = 'upi',
        amount_paise = v_amount,
        provider = 'demo_gateway',
        provider_ref = p_ref,
        confirmed_by = null,
        confirmed_at = now()
    where id = v_pending.id;
  else
    insert into payments
      (session_id, method, amount_paise, status, provider, provider_ref, confirmed_at)
    values
      (p_session_id, 'upi', v_amount, 'confirmed', 'demo_gateway', p_ref, now());
  end if;

  update table_sessions
  set status = 'closed', closed_at = now(), closed_by = null
  where id = p_session_id;

  update waiter_calls
  set status = 'resolved', resolved_at = now()
  where session_id = p_session_id and status in ('open', 'attending');

  return jsonb_build_object(
    'ok', true,
    'reference', p_ref,
    'amount_paise', v_amount
  );
end;
$$;

revoke execute on function public.demo_gateway_pay(uuid, text)
  from public, anon, authenticated;
grant execute on function public.demo_gateway_pay(uuid, text) to service_role;

notify pgrst, 'reload schema';
create table if not exists rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 0
);

-- No policies on purpose: only the service role can touch this table.
alter table rate_limits enable row level security;

create or replace function public.check_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row rate_limits%rowtype;
begin
  -- Fixed-window counter, updated atomically
  insert into rate_limits (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update
  set window_start = case
        when rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
        then now()
        else rate_limits.window_start
      end,
      count = case
        when rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
        then 1
        else rate_limits.count + 1
      end
  returning * into v_row;

  -- Occasional cleanup so the table does not grow forever
  if random() < 0.02 then
    delete from rate_limits where window_start < now() - interval '1 day';
  end if;

  if v_row.count > p_limit then
    return jsonb_build_object(
      'allowed', false,
      'retry_after', greatest(
        1,
        ceil(extract(epoch from (
          v_row.window_start + make_interval(secs => p_window_seconds) - now()
        )))::int
      )
    );
  end if;

  return jsonb_build_object('allowed', true);
end;
$$;

revoke execute on function public.check_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer)
  to service_role;

notify pgrst, 'reload schema';
create or replace function public.owner_save_menu_item(
  p_id uuid,
  p_data jsonb,
  p_allergens jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_base text;
  v_slug text;
  v_n integer := 1;
  v_ingredients text[];
begin
  v_ingredients := array(
    select jsonb_array_elements_text(coalesce(p_data -> 'ingredients', '[]'::jsonb))
  );

  if p_id is null then
    -- New item: build a unique slug from the name
    v_base := trim(both '-' from regexp_replace(lower(p_data ->> 'name'), '[^a-z0-9]+', '-', 'g'));
    if v_base = '' then
      v_base := 'item';
    end if;

    v_slug := v_base;
    while exists (select 1 from menu_items where slug = v_slug) loop
      v_n := v_n + 1;
      v_slug := v_base || '-' || v_n;
    end loop;

    insert into menu_items (
      category_id, name, slug, description, price_paise, ingredients,
      is_veg, allergens_confirmed, is_available, is_active,
      prep_minutes, sort_order
    ) values (
      (p_data ->> 'category_id')::uuid,
      p_data ->> 'name',
      v_slug,
      coalesce(p_data ->> 'description', ''),
      (p_data ->> 'price_paise')::int,
      v_ingredients,
      (p_data ->> 'is_veg')::boolean,
      (p_data ->> 'allergens_confirmed')::boolean,
      (p_data ->> 'is_available')::boolean,
      (p_data ->> 'is_active')::boolean,
      (p_data ->> 'prep_minutes')::int,
      (p_data ->> 'sort_order')::int
    )
    returning id into v_id;
  else
    update menu_items
    set category_id = (p_data ->> 'category_id')::uuid,
        name = p_data ->> 'name',
        description = coalesce(p_data ->> 'description', ''),
        price_paise = (p_data ->> 'price_paise')::int,
        ingredients = v_ingredients,
        is_veg = (p_data ->> 'is_veg')::boolean,
        allergens_confirmed = (p_data ->> 'allergens_confirmed')::boolean,
        is_available = (p_data ->> 'is_available')::boolean,
        is_active = (p_data ->> 'is_active')::boolean,
        prep_minutes = (p_data ->> 'prep_minutes')::int,
        sort_order = (p_data ->> 'sort_order')::int
    where id = p_id
    returning id into v_id;

    if v_id is null then
      return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
    end if;
  end if;

  -- Replace the allergen links in the same transaction
  delete from menu_item_allergens where menu_item_id = v_id;

  insert into menu_item_allergens (menu_item_id, allergen_id, level)
  select v_id, (a ->> 'allergen_id')::uuid, (a ->> 'level')::allergen_level
  from jsonb_array_elements(coalesce(p_allergens, '[]'::jsonb)) as a;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke execute on function public.owner_save_menu_item(uuid, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.owner_save_menu_item(uuid, jsonb, jsonb)
  to service_role;

notify pgrst, 'reload schema';
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 1048576, array['image/jpeg'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.owner_save_menu_item(
  p_id uuid,
  p_data jsonb,
  p_allergens jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_base text;
  v_slug text;
  v_n integer := 1;
  v_ingredients text[];
  v_image text := nullif(p_data ->> 'image_url', '');
begin
  v_ingredients := array(
    select jsonb_array_elements_text(coalesce(p_data -> 'ingredients', '[]'::jsonb))
  );

  if p_id is null then
    v_base := trim(both '-' from regexp_replace(lower(p_data ->> 'name'), '[^a-z0-9]+', '-', 'g'));
    if v_base = '' then
      v_base := 'item';
    end if;

    v_slug := v_base;
    while exists (select 1 from menu_items where slug = v_slug) loop
      v_n := v_n + 1;
      v_slug := v_base || '-' || v_n;
    end loop;

    insert into menu_items (
      category_id, name, slug, description, price_paise, image_url, ingredients,
      is_veg, allergens_confirmed, is_available, is_active,
      prep_minutes, sort_order
    ) values (
      (p_data ->> 'category_id')::uuid,
      p_data ->> 'name',
      v_slug,
      coalesce(p_data ->> 'description', ''),
      (p_data ->> 'price_paise')::int,
      v_image,
      v_ingredients,
      (p_data ->> 'is_veg')::boolean,
      (p_data ->> 'allergens_confirmed')::boolean,
      (p_data ->> 'is_available')::boolean,
      (p_data ->> 'is_active')::boolean,
      (p_data ->> 'prep_minutes')::int,
      (p_data ->> 'sort_order')::int
    )
    returning id into v_id;
  else
    update menu_items
    set category_id = (p_data ->> 'category_id')::uuid,
        name = p_data ->> 'name',
        description = coalesce(p_data ->> 'description', ''),
        price_paise = (p_data ->> 'price_paise')::int,
        image_url = v_image,
        ingredients = v_ingredients,
        is_veg = (p_data ->> 'is_veg')::boolean,
        allergens_confirmed = (p_data ->> 'allergens_confirmed')::boolean,
        is_available = (p_data ->> 'is_available')::boolean,
        is_active = (p_data ->> 'is_active')::boolean,
        prep_minutes = (p_data ->> 'prep_minutes')::int,
        sort_order = (p_data ->> 'sort_order')::int
    where id = p_id
    returning id into v_id;

    if v_id is null then
      return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
    end if;
  end if;

  delete from menu_item_allergens where menu_item_id = v_id;

  insert into menu_item_allergens (menu_item_id, allergen_id, level)
  select v_id, (a ->> 'allergen_id')::uuid, (a ->> 'level')::allergen_level
  from jsonb_array_elements(coalesce(p_allergens, '[]'::jsonb)) as a;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke execute on function public.owner_save_menu_item(uuid, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.owner_save_menu_item(uuid, jsonb, jsonb)
  to service_role;

notify pgrst, 'reload schema';
