-- DEMO DATA ONLY. Never run this on a real restaurant's database.
-- Every demo order has client_request_id starting with 'demo-' so it can be removed.
do $$
declare
  v_day integer;
  v_visits integer;
  v_visit integer;
  v_orders integer;
  v_o integer;
  v_lines integer;
  v_l integer;
  v_table uuid;
  v_session uuid;
  v_order uuid;
  v_item menu_items%rowtype;
  v_r double precision;
  v_hour integer;
  v_base timestamptz;
  v_placed timestamptz;
  v_accepted timestamptz;
  v_ready timestamptz;
  v_closed timestamptz;
  v_total integer;
  v_upi boolean;
begin
  for v_day in 0..13 loop
    v_visits := 10 + floor(random() * 18)::int;

    for v_visit in 1..v_visits loop
      select id into v_table
      from dining_tables
      where is_active
      order by random()
      limit 1;

      -- Lunch (12 to 14) and dinner (19 to 21) are busiest, in Indian time
      v_r := random();
      v_hour := case
        when v_r < 0.4 then 12 + floor(random() * 3)::int
        when v_r < 0.9 then 19 + floor(random() * 3)::int
        else 16 + floor(random() * 3)::int
      end;

      v_base := (
        date_trunc('day', now() at time zone 'Asia/Kolkata')
        - make_interval(days => v_day)
        + make_interval(hours => v_hour, mins => floor(random() * 60)::int)
      ) at time zone 'Asia/Kolkata';

      -- Skip visits that would be in the future
      continue when v_base > now() - interval '90 minutes';

      v_closed := v_base + make_interval(mins => 60 + floor(random() * 40)::int);

      insert into table_sessions (table_id, status, opened_at, expires_at, closed_at)
      values (v_table, 'closed', v_base, v_base + interval '4 hours', v_closed)
      returning id into v_session;

      v_orders := 1 + floor(random() * 2)::int;

      for v_o in 1..v_orders loop
        v_placed := v_base + make_interval(mins => (v_o - 1) * 25, secs => floor(random() * 60)::int);
        v_accepted := v_placed + make_interval(secs => 20 + floor(random() * 70)::int);
        v_ready := v_accepted + make_interval(mins => 8 + floor(random() * 17)::int);

        insert into orders
          (session_id, status, placed_at, accepted_at, ready_at, served_at, client_request_id)
        values
          (v_session, 'served', v_placed, v_accepted, v_ready,
           v_ready + interval '2 minutes', 'demo-' || gen_random_uuid()::text)
        returning id into v_order;

        v_lines := 1 + floor(random() * 4)::int;

        for v_l in 1..v_lines loop
          -- Popular dishes get picked more often than others
          select * into v_item
          from menu_items
          where is_active
          order by random() * (1 + abs(hashtext(name)) % 5) desc
          limit 1;

          insert into order_items
            (order_id, menu_item_id, name_snapshot, price_paise_snapshot, quantity, status)
          values
            (v_order, v_item.id, v_item.name, v_item.price_paise,
             1 + floor(random() * 3)::int, 'served');
        end loop;
      end loop;

      v_total := (public.compute_bill(v_session) ->> 'total_paise')::int;
      v_upi := random() < 0.65;

      if v_total > 0 then
        insert into payments
          (session_id, method, amount_paise, status, provider, confirmed_at)
        values
          (v_session,
           case when v_upi then 'upi'::payment_method else 'cash'::payment_method end,
           v_total, 'confirmed',
           case when v_upi then 'demo_gateway' else 'manual' end,
           v_closed - interval '3 minutes');
      end if;
    end loop;
  end loop;
end;
$$;