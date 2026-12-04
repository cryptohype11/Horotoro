-- Run this SQL once in Supabase Dashboard -> SQL Editor -> New Query

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  email text not null,
  withdrawal_password text not null check (withdrawal_password ~ '^[0-9]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_portfolios (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance numeric not null default 1200,
  total_earned numeric not null default 0,
  active_rentals jsonb not null default '[]'::jsonb,
  bills jsonb not null default '[]'::jsonb,
  withdrawals jsonb not null default '[]'::jsonb,
  deposits jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.user_extras (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points integer not null default 280,
  bank_card jsonb,
  spins_used_today integer not null default 0,
  tier1_spins_used integer not null default 0,
  team_claims jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.user_portfolios enable row level security;
alter table public.user_extras enable row level security;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users read own portfolio" on public.user_portfolios;
create policy "Users read own portfolio"
  on public.user_portfolios for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own portfolio" on public.user_portfolios;
create policy "Users insert own portfolio"
  on public.user_portfolios for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own portfolio" on public.user_portfolios;
create policy "Users update own portfolio"
  on public.user_portfolios for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users read own extras" on public.user_extras;
create policy "Users read own extras"
  on public.user_extras for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own extras" on public.user_extras;
create policy "Users insert own extras"
  on public.user_extras for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own extras" on public.user_extras;
create policy "Users update own extras"
  on public.user_extras for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Lookup email for username-based login without exposing profiles table
create or replace function public.get_email_by_username(p_username text)
returns text
language sql
security definer
set search_path = public
as $$
  select email
  from public.profiles
  where lower(username) = lower(trim(p_username))
  limit 1;
$$;

grant execute on function public.get_email_by_username(text) to anon, authenticated;

-- Check username uniqueness before signUp without exposing profiles table
create or replace function public.is_username_available(p_username text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select not exists (
    select 1
    from public.profiles
    where lower(username) = lower(trim(p_username))
  );
$$;

grant execute on function public.is_username_available(text) to anon, authenticated;
