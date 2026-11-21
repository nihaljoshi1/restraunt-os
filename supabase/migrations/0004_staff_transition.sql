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