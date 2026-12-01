-- Run this new file once, after 202612010001_create_subscriptions.sql.
-- Records manual payment check-ins and advances their due dates atomically.
begin;

create table public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0 and amount <= 1000000000),
  currency text not null default 'LKR' check (currency = 'LKR'),
  cycle text not null check (cycle in ('Monthly', 'Yearly')),
  due_date date not null,
  paid_on date not null,
  next_date date not null check (next_date > due_date),
  billing_day smallint not null check (billing_day between 1 and 31),
  billing_month smallint not null check (billing_month between 1 and 12),
  created_at timestamptz not null default now(),
  unique (subscription_id, due_date, cycle)
);

create index subscription_payments_owner_history_idx
  on public.subscription_payments (user_id, subscription_id, created_at desc);

alter table public.subscription_payments enable row level security;
revoke all on table public.subscription_payments from public, anon, authenticated;
grant select on table public.subscription_payments to authenticated;

create policy "Users can read their own payment history"
  on public.subscription_payments for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- The function is the only client-accessible way to add history. It checks the
-- caller explicitly because SECURITY DEFINER runs with its owner's privileges.
create function public.mark_subscription_paid(
  p_subscription_id uuid,
  p_due_date date,
  p_cycle text
)
returns setof public.subscriptions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_sub public.subscriptions%rowtype;
  v_previous public.subscription_payments%rowtype;
  v_first date;
  v_next date;
  v_day integer;
  v_month integer;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'Sign in before recording a payment.';
  end if;

  -- Serializes concurrent clicks/devices for this subscription.
  select s.* into v_sub
    from public.subscriptions s
    where s.id = p_subscription_id and s.user_id = v_user
    for update;

  if not found then
    raise exception using errcode = 'PT404', message = 'This subscription is unavailable.';
  end if;

  -- Retrying a completed request must not advance the next billing period again.
  if exists (
    select 1 from public.subscription_payments p
    where p.subscription_id = v_sub.id and p.user_id = v_user
      and p.due_date = p_due_date and p.cycle = p_cycle
  ) then
    if v_sub.next_date = p_due_date and v_sub.cycle = p_cycle then
      raise exception using errcode = 'ST002', message = 'This billing period is already recorded. Check the next payment date.';
    end if;
    return next v_sub;
    return;
  end if;

  if v_sub.next_date is distinct from p_due_date or v_sub.cycle is distinct from p_cycle then
    raise exception using errcode = 'ST001', message = 'The billing date or cycle changed. Refresh before recording this payment.';
  end if;
  if v_sub.paused then
    raise exception using errcode = 'ST003', message = 'Resume this subscription before recording a payment.';
  end if;

  -- Keep the original day through short months (Jan 31 -> Feb 28 -> Mar 31).
  -- Editing the due date or cycle breaks the chain and starts a new schedule.
  select p.* into v_previous
    from public.subscription_payments p
    where p.subscription_id = v_sub.id and p.user_id = v_user
      and p.next_date = v_sub.next_date and p.cycle = v_sub.cycle
    order by p.created_at desc, p.id desc limit 1;

  v_day := coalesce(v_previous.billing_day, extract(day from v_sub.next_date)::integer);
  v_month := coalesce(v_previous.billing_month, extract(month from v_sub.next_date)::integer);
  if v_sub.cycle = 'Monthly' then
    v_first := (date_trunc('month', v_sub.next_date::timestamp) + interval '1 month')::date;
  else
    v_first := make_date(extract(year from v_sub.next_date)::integer + 1, v_month, 1);
  end if;
  if extract(year from v_first) > 9999 then
    raise exception using errcode = '22008', message = 'The next billing date is outside the supported range.';
  end if;
  v_next := v_first + (least(v_day, extract(day from (v_first + interval '1 month' - interval '1 day'))::integer) - 1);

  insert into public.subscription_payments (
    subscription_id, user_id, amount, cycle, due_date, paid_on,
    next_date, billing_day, billing_month
  ) values (
    v_sub.id, v_user, v_sub.amount, v_sub.cycle, v_sub.next_date,
    (now() at time zone 'Asia/Colombo')::date, v_next, v_day, v_month
  );

  update public.subscriptions s set next_date = v_next
    where s.id = v_sub.id and s.user_id = v_user
    returning s.* into v_sub;
  return next v_sub;
end;
$$;

revoke all on function public.mark_subscription_paid(uuid, date, text) from public, anon, authenticated;
grant execute on function public.mark_subscription_paid(uuid, date, text) to authenticated;
notify pgrst, 'reload schema';

commit;
