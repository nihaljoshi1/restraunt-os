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