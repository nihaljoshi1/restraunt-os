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