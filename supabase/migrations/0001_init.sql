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