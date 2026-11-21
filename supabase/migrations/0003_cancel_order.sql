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