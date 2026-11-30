-- Run this whole file once in your Supabase project's SQL Editor.
-- Creates an empty table for the recurring payments users add to SubTrack.
begin;

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  plan text not null default 'Personal plan' check (char_length(trim(plan)) between 1 and 80),
  category text not null check (category in ('Entertainment', 'Productivity', 'Lifestyle', 'Utilities')),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 1000000000),
  cycle text not null check (cycle in ('Monthly', 'Yearly')),
  next_date date not null,
  last_used date not null default current_date,
  members smallint not null default 1 check (members between 1 and 20),
  paused boolean not null default false,
  brand text not null default 'custom' check (char_length(trim(brand)) between 1 and 40),
  created_at timestamptz not null default now()
);

comment on table public.subscriptions is 'User-owned recurring payments tracked in SubTrack. Amounts are in LKR.';

create index subscriptions_user_next_date_idx
  on public.subscriptions (user_id, next_date);

alter table public.subscriptions enable row level security;

-- Remove inherited table grants, then allow only the operations the app uses.
revoke all on table public.subscriptions from public, anon, authenticated;
grant select, insert, update, delete on table public.subscriptions to authenticated;

create policy "Users can read their own subscriptions"
  on public.subscriptions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own subscriptions"
  on public.subscriptions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own subscriptions"
  on public.subscriptions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own subscriptions"
  on public.subscriptions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

commit;
