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