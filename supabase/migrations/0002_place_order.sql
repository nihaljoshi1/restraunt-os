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