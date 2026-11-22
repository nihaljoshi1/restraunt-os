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