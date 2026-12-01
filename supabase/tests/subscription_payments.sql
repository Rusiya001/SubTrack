-- Optional regression checks: run as the project administrator in SQL Editor
-- after both migrations. Needs one registered account. All test data rolls back.
-- If a check fails, run ROLLBACK; before retrying.
begin;

do $$
declare
  v_owner uuid;
  v_monthly uuid := gen_random_uuid();
  v_yearly uuid := gen_random_uuid();
  v_paused uuid := gen_random_uuid();
begin
  select id into v_owner from auth.users order by created_at, id limit 1;
  if v_owner is null then
    raise exception 'Create a registered account before running these checks.';
  end if;

  perform set_config('subtrack_test.owner', v_owner::text, true);
  perform set_config('subtrack_test.monthly', v_monthly::text, true);
  perform set_config('subtrack_test.yearly', v_yearly::text, true);
  perform set_config('subtrack_test.paused', v_paused::text, true);
  perform set_config('request.jwt.claim.sub', v_owner::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);

  insert into public.subscriptions (id, user_id, name, category, amount, cycle, next_date, last_used, paused)
  values
    (v_monthly, v_owner, 'Payment regression: monthly', 'Utilities', 1250.50, 'Monthly', '2027-01-31', '2026-12-01', false),
    (v_yearly, v_owner, 'Payment regression: yearly', 'Utilities', 2000, 'Yearly', '2024-02-29', '2026-12-01', false),
    (v_paused, v_owner, 'Payment regression: paused', 'Utilities', 100, 'Monthly', '2027-01-15', '2026-12-01', true);

  if has_table_privilege('anon', 'public.subscription_payments', 'SELECT')
    or has_function_privilege('anon', 'public.mark_subscription_paid(uuid,date,text)', 'EXECUTE') then
    raise exception 'Anonymous clients must not have payment access.';
  end if;
end;
$$;

set local role authenticated;

do $$
declare
  v_monthly uuid := current_setting('subtrack_test.monthly')::uuid;
  v_yearly uuid := current_setting('subtrack_test.yearly')::uuid;
  v_paused uuid := current_setting('subtrack_test.paused')::uuid;
  v_sub public.subscriptions%rowtype;
  v_due date := '2024-02-29';
  v_expected date;
begin
  select * into strict v_sub from public.mark_subscription_paid(v_monthly, '2027-01-31', 'Monthly');
  if v_sub.next_date <> date '2027-02-28' or v_sub.last_used <> date '2026-12-01' then
    raise exception 'Monthly advancement changed the wrong date.';
  end if;
  if not exists (
    select 1 from public.subscription_payments
    where subscription_id = v_monthly and amount = 1250.50 and currency = 'LKR'
      and due_date = date '2027-01-31' and next_date = date '2027-02-28'
      and paid_on = (now() at time zone 'Asia/Colombo')::date and billing_day = 31
  ) then
    raise exception 'The full bill and its schedule were not recorded.';
  end if;

  select * into strict v_sub from public.mark_subscription_paid(v_monthly, '2027-01-31', 'Monthly');
  if v_sub.next_date <> date '2027-02-28'
    or (select count(*) from public.subscription_payments where subscription_id = v_monthly) <> 1 then
    raise exception 'Retrying a paid period duplicated the payment.';
  end if;

  select * into strict v_sub from public.mark_subscription_paid(v_monthly, '2027-02-28', 'Monthly');
  if v_sub.next_date <> date '2027-03-31' then
    raise exception 'The original monthly billing day was lost.';
  end if;

  foreach v_expected in array array[date '2025-02-28', date '2026-02-28', date '2027-02-28', date '2028-02-29'] loop
    select * into strict v_sub from public.mark_subscription_paid(v_yearly, v_due, 'Yearly');
    if v_sub.next_date <> v_expected then
      raise exception 'Yearly leap-day advancement failed: expected %, got %.', v_expected, v_sub.next_date;
    end if;
    v_due := v_expected;
  end loop;

  begin
    perform public.mark_subscription_paid(v_paused, '2027-01-15', 'Monthly');
    raise exception 'A paused subscription accepted a payment.';
  exception when sqlstate 'ST003' then null;
  end;
  begin
    perform public.mark_subscription_paid(v_monthly, '2027-04-30', 'Monthly');
    raise exception 'A stale due date accepted a payment.';
  exception when sqlstate 'ST001' then null;
  end;

  update public.subscriptions set next_date = '2027-01-31' where id = v_monthly;
  begin
    perform public.mark_subscription_paid(v_monthly, '2027-01-31', 'Monthly');
    raise exception 'A manually rewound period was recorded twice.';
  exception when sqlstate 'ST002' then null;
  end;

  begin
    insert into public.subscription_payments (
      subscription_id, user_id, amount, cycle, due_date, paid_on, next_date, billing_day, billing_month
    ) values (
      v_monthly, auth.uid(), 1, 'Monthly', '2030-01-01', '2030-01-01', '2030-02-01', 1, 1
    );
    raise exception 'Clients can bypass the function to insert payment history.';
  exception when insufficient_privilege then null;
  end;

  -- Simulate another account without creating or changing a real auth user.
  perform set_config('request.jwt.claim.sub', 'ffffffff-ffff-4fff-8fff-ffffffffffff', true);
  perform set_config('request.jwt.claims', '{"sub":"ffffffff-ffff-4fff-8fff-ffffffffffff","role":"authenticated"}', true);
  if exists (select 1 from public.subscription_payments where subscription_id in (v_monthly, v_yearly, v_paused)) then
    raise exception 'Another account can read the payment history.';
  end if;
  begin
    perform public.mark_subscription_paid(v_monthly, '2027-03-31', 'Monthly');
    raise exception 'Another account can record a payment for this subscription.';
  exception when sqlstate 'PT404' then null;
  end;
end;
$$;

reset role;
rollback;

select 'Payment checks passed; all test records were rolled back.' as result;
