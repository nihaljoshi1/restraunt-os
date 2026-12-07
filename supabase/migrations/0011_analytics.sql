create or replace function public.owner_analytics(p_days integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tz constant text := 'Asia/Kolkata';
  v_from timestamptz;
  v_to timestamptz := now();
  v_rev jsonb;
  v_orders jsonb;
  v_daily jsonb;
  v_hours jsonb;
  v_items jsonb;
  v_methods jsonb;
begin
  if p_days is null or p_days not between 1 and 90 then
    p_days := 7;
  end if;

  -- Start of the first day, in Indian time
  v_from := (
    date_trunc('day', now() at time zone v_tz) - make_interval(days => p_days - 1)
  ) at time zone v_tz;

  select jsonb_build_object(
    'revenue_paise', coalesce(sum(p.amount_paise), 0),
    'paid_bills', count(p.id)
  )
  into v_rev
  from payments p
  where p.status = 'confirmed'
    and p.confirmed_at >= v_from
    and p.confirmed_at <= v_to;

  select jsonb_build_object(
    'orders', count(*) filter (where o.status <> 'cancelled'),
    'cancelled', count(*) filter (where o.status = 'cancelled'),
    'avg_prep_minutes', round((
      avg(extract(epoch from (o.ready_at - o.accepted_at)) / 60.0)
        filter (where o.ready_at is not null and o.accepted_at is not null)
    )::numeric, 1),
    'avg_accept_seconds', round((
      avg(extract(epoch from (o.accepted_at - o.placed_at)))
        filter (where o.accepted_at is not null)
    )::numeric, 0),
    'late_orders', count(*) filter (
      where o.ready_at is not null
        and o.accepted_at is not null
        and o.ready_at - o.accepted_at > interval '20 minutes'
    )
  )
  into v_orders
  from orders o
  where o.placed_at >= v_from
    and o.placed_at <= v_to;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('date', d.day, 'revenue_paise', coalesce(r.total, 0))
      order by d.day
    ),
    '[]'::jsonb
  )
  into v_daily
  from (
    select (v_from at time zone v_tz)::date + g as day
    from generate_series(0, p_days - 1) as g
  ) d
  left join (
    select (p.confirmed_at at time zone v_tz)::date as day,
           sum(p.amount_paise) as total
    from payments p
    where p.status = 'confirmed'
      and p.confirmed_at >= v_from
      and p.confirmed_at <= v_to
    group by 1
  ) r on r.day = d.day;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('hour', h, 'orders', coalesce(c.n, 0))
      order by h
    ),
    '[]'::jsonb
  )
  into v_hours
  from generate_series(0, 23) as h
  left join (
    select extract(hour from o.placed_at at time zone v_tz)::int as hr,
           count(*) as n
    from orders o
    where o.placed_at >= v_from
      and o.placed_at <= v_to
      and o.status <> 'cancelled'
    group by 1
  ) c on c.hr = h;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'name', t.name,
        'quantity', t.qty,
        'revenue_paise', t.rev
      )
      order by t.qty desc, t.rev desc
    ),
    '[]'::jsonb
  )
  into v_items
  from (
    select i.name_snapshot as name,
           sum(i.quantity) as qty,
           sum(i.quantity * i.price_paise_snapshot) as rev
    from order_items i
    join orders o on o.id = i.order_id
    where o.placed_at >= v_from
      and o.placed_at <= v_to
      and o.status <> 'cancelled'
      and i.status <> 'cancelled'
    group by i.name_snapshot
    order by sum(i.quantity) desc, sum(i.quantity * i.price_paise_snapshot) desc
    limit 8
  ) t;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'method', m.method,
        'bills', m.bills,
        'total_paise', m.total
      )
      order by m.total desc
    ),
    '[]'::jsonb
  )
  into v_methods
  from (
    select p.method::text as method,
           count(*) as bills,
           sum(p.amount_paise) as total
    from payments p
    where p.status = 'confirmed'
      and p.confirmed_at >= v_from
      and p.confirmed_at <= v_to
    group by p.method
  ) m;

  return jsonb_build_object(
    'days', p_days,
    'revenue', v_rev,
    'orders', v_orders,
    'daily', v_daily,
    'hours', v_hours,
    'items', v_items,
    'methods', v_methods
  );
end;
$$;

revoke execute on function public.owner_analytics(integer)
  from public, anon, authenticated;
grant execute on function public.owner_analytics(integer) to service_role;

notify pgrst, 'reload schema';