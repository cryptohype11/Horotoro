-- Run this SQL in Supabase Dashboard -> SQL Editor -> New Query

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  email text not null,
  withdrawal_password text not null check (withdrawal_password ~ '^[0-9]{6}$'),
  referral_code text unique,
  referred_by uuid references public.profiles(id) on delete set null,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists referral_code text;
alter table public.profiles add column if not exists referred_by uuid references public.profiles(id) on delete set null;
alter table public.profiles add column if not exists is_admin boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_referral_code_key' and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles add constraint profiles_referral_code_key unique (referral_code);
  end if;
end $$;

do $$
begin
  create unique index if not exists profiles_username_lower_uniq
    on public.profiles (lower(trim(username)));
exception when others then null;
end $$;

do $$
begin
  create unique index if not exists profiles_email_lower_uniq
    on public.profiles (lower(trim(email)));
exception when others then null;
end $$;

create index if not exists profiles_referred_by_idx
  on public.profiles (referred_by)
  where referred_by is not null;

create index if not exists profiles_referral_code_upper_idx
  on public.profiles (upper(trim(coalesce(referral_code, ''))));

create or replace function public.enforce_unique_profile_identity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.username := trim(coalesce(new.username, ''));
  new.email := lower(trim(coalesce(new.email, '')));

  if new.username = '' or new.email = '' then
    raise exception 'username_or_email_required';
  end if;

  if new.email !~* '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.com$' then
    raise exception 'invalid_email_format';
  end if;

  if exists (
    select 1 from public.profiles p
    where p.id <> new.id
      and lower(trim(p.username)) = lower(new.username)
  ) then
    raise exception 'duplicate_username_taken';
  end if;

  if exists (
    select 1 from public.profiles p
    where p.id <> new.id
      and lower(trim(p.email)) = new.email
  ) then
    raise exception 'duplicate_email_taken';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_unique_identity on public.profiles;
create trigger trg_profiles_unique_identity
  before insert or update on public.profiles
  for each row
  execute function public.enforce_unique_profile_identity();

create or replace function public._extract_invite_code(p_raw text)
returns text
language sql
immutable
as $$
  select upper(trim(
    coalesce(
      nullif((regexp_match(coalesce(p_raw, ''), '[?&](?:invite|ref)=([^&#\s]+)', 'i'))[1], ''),
      trim(coalesce(p_raw, ''))
    )
  ));
$$;

create or replace function public._derive_eg_code(p_seed text)
returns text
language plpgsql
immutable
as $$
declare
  v_h bigint := 2166136261;
  v_prime bigint := 16777619;
  v_mask bigint := 4294967295;
  v_len integer := coalesce(length(p_seed), 0);
  v_i integer;
  v_alphabet text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  v_b36 text := '';
begin
  for v_i in 1..v_len loop
    v_h := (v_h # ascii(substring(p_seed from v_i for 1))::bigint) & v_mask;
    v_h := (v_h * v_prime) & v_mask;
  end loop;

  if v_h = 0 then
    v_b36 := '0';
  else
    while v_h > 0 loop
      v_b36 := substr(v_alphabet, (v_h % 36)::integer + 1, 1) || v_b36;
      v_h := v_h / 36;
    end loop;
  end if;

  return 'EG' || substring(lpad(v_b36, 6, '0') from 1 for 6);
end;
$$;

update public.profiles
set referral_code = public._derive_eg_code(id::text)
where referral_code is null or trim(referral_code) = '';

create table if not exists public.user_portfolios (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance numeric not null default 0,
  total_earned numeric not null default 0,
  active_rentals jsonb not null default '[]'::jsonb,
  bills jsonb not null default '[]'::jsonb,
  withdrawals jsonb not null default '[]'::jsonb,
  deposits jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_portfolios alter column balance set default 0;

create table if not exists public.user_extras (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points integer not null default 0,
  bank_card jsonb,
  spins_used_today integer not null default 0,
  tier1_spins_used integer not null default 0,
  team_claims jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_extras alter column points set default 0;

create table if not exists public.deposit_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_number text unique not null,
  amount numeric not null check (amount >= 100),
  method text not null,
  sender_number text not null,
  trx_id text not null,
  status text not null default 'pending' check (status in ('pending', 'successful', 'rejected')),
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create table if not exists public.withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_number text unique not null,
  amount numeric not null check (amount >= 250),
  method text not null,
  account_number text not null,
  account_holder text not null,
  audit_status text not null default 'pending' check (audit_status in ('pending', 'successful', 'rejected')),
  account_status text not null default 'processing' check (account_status in ('processing', 'deposit_successful', 'rejected')),
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create table if not exists public.payment_settings (
  id integer primary key default 1 check (id = 1),
  bkash_number text not null default '',
  nagad_number text not null default '',
  rocket_number text not null default '',
  support_telegram text not null default '@Evergreen_BD_Support',
  support_whatsapp text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.payment_settings (id)
values (1)
on conflict (id) do nothing;

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  channel text not null check (channel in ('telegram', 'whatsapp')),
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.reward_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vip_index integer not null check (vip_index >= 0 and vip_index <= 2),
  vip_name text not null,
  claim_kind text not null check (claim_kind in ('cash', 'salary')),
  amount numeric not null check (amount > 0),
  tier1_active_count integer not null default 0,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create unique index if not exists reward_claims_active_uniq
  on public.reward_claims (user_id, vip_index, claim_kind)
  where status <> 'rejected';

create index if not exists deposit_requests_user_status_idx
  on public.deposit_requests (user_id, status);

create index if not exists deposit_requests_pending_created_idx
  on public.deposit_requests (status, created_at desc);

do $$
begin
  create unique index if not exists deposit_requests_active_trx_uniq
    on public.deposit_requests (upper(trim(trx_id)))
    where status <> 'rejected';
exception when others then null;
end $$;

create index if not exists withdrawal_requests_user_created_idx
  on public.withdrawal_requests (user_id, created_at desc);

create index if not exists withdrawal_requests_audit_created_idx
  on public.withdrawal_requests (audit_status, created_at desc);

create index if not exists reward_claims_status_created_idx
  on public.reward_claims (status, created_at desc);

-- Remove old demo/seeded balances and fake CHAYAN KHAN / welcome records from existing accounts
update public.user_portfolios
set
  balance = greatest(
    0,
    balance - case
      when exists (
        select 1 from jsonb_array_elements(bills) b where b->>'id' = 'bill-welcome'
      ) then 1200
      else 0
    end
  ),
  bills = coalesce(
    (
      select jsonb_agg(b)
      from jsonb_array_elements(bills) b
      where b->>'id' <> 'bill-welcome'
    ),
    '[]'::jsonb
  ),
  withdrawals = coalesce(
    (
      select jsonb_agg(w)
      from jsonb_array_elements(withdrawals) w
      where w->>'id' <> 'wd-initial-1'
        and coalesce(w->>'accountHolder', '') <> 'CHAYAN KHAN'
    ),
    '[]'::jsonb
  ),
  deposits = coalesce(
    (
      select jsonb_agg(d)
      from jsonb_array_elements(deposits) d
      where d->>'id' <> 'dep-initial-1'
    ),
    '[]'::jsonb
  )
where
  exists (select 1 from jsonb_array_elements(bills) b where b->>'id' = 'bill-welcome')
  or exists (select 1 from jsonb_array_elements(withdrawals) w where w->>'id' = 'wd-initial-1')
  or exists (select 1 from jsonb_array_elements(deposits) d where d->>'id' = 'dep-initial-1');

update public.user_extras
set points = 0
where points = 280 and spins_used_today = 0 and tier1_spins_used = 0;

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.user_portfolios enable row level security;
alter table public.user_extras enable row level security;
alter table public.deposit_requests enable row level security;
alter table public.withdrawal_requests enable row level security;
alter table public.payment_settings enable row level security;
alter table public.support_messages enable row level security;
alter table public.reward_claims enable row level security;

-- Profiles RLS (prevent self-escalation of is_admin)
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id and is_admin = false);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and is_admin = (select p.is_admin from public.profiles p where p.id = auth.uid())
  );

-- Portfolios RLS
drop policy if exists "Users read own portfolio" on public.user_portfolios;
create policy "Users read own portfolio"
  on public.user_portfolios for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own portfolio" on public.user_portfolios;
create policy "Users insert own portfolio"
  on public.user_portfolios for insert
  with check (auth.uid() = user_id and balance = 0 and total_earned = 0);

drop policy if exists "Users update own portfolio" on public.user_portfolios;
drop policy if exists "Admins read all portfolios" on public.user_portfolios;
create policy "Admins read all portfolios"
  on public.user_portfolios for select
  using (exists (select 1 from public.profiles where id = auth.uid() and is_admin = true));

-- Extras RLS
drop policy if exists "Users read own extras" on public.user_extras;
create policy "Users read own extras"
  on public.user_extras for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own extras" on public.user_extras;
create policy "Users insert own extras"
  on public.user_extras for insert
  with check (auth.uid() = user_id and points = 0);

drop policy if exists "Users update own extras" on public.user_extras;
create policy "Users update own extras"
  on public.user_extras for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and points = (select e.points from public.user_extras e where e.user_id = auth.uid())
    and tier1_spins_used = (select e.tier1_spins_used from public.user_extras e where e.user_id = auth.uid())
  );

-- Deposit & Withdrawal requests RLS
drop policy if exists "Users read own deposits" on public.deposit_requests;
create policy "Users read own deposits"
  on public.deposit_requests for select
  using (
    auth.uid() = user_id
    or exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

drop policy if exists "Users read own withdrawals" on public.withdrawal_requests;
create policy "Users read own withdrawals"
  on public.withdrawal_requests for select
  using (
    auth.uid() = user_id
    or exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

-- Payment settings & Support messages RLS
drop policy if exists "Authenticated users read payment settings" on public.payment_settings;
create policy "Authenticated users read payment settings"
  on public.payment_settings for select
  to authenticated
  using (true);

drop policy if exists "Users insert own support messages" on public.support_messages;
create policy "Users insert own support messages"
  on public.support_messages for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users read own support messages" on public.support_messages;
create policy "Users read own support messages"
  on public.support_messages for select
  using (
    auth.uid() = user_id
    or exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

drop policy if exists "Users read own reward claims" on public.reward_claims;
create policy "Users read own reward claims"
  on public.reward_claims for select
  using (
    auth.uid() = user_id
    or exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

-- Auth Helper RPCs
create or replace function public.get_email_by_username(p_username text)
returns text
language sql
security definer
set search_path = public, auth
as $$
  select coalesce(
    (
      select email
      from public.profiles
      where lower(trim(username)) = lower(trim(p_username))
      limit 1
    ),
    (
      select email
      from auth.users
      where lower(trim(coalesce(raw_user_meta_data->>'username', ''))) = lower(trim(p_username))
      limit 1
    )
  );
$$;

grant execute on function public.get_email_by_username(text) to anon, authenticated;

create or replace function public.is_username_available(p_username text)
returns boolean
language sql
security definer
set search_path = public, auth
as $$
  select
    length(trim(coalesce(p_username, ''))) >= 3
    and not exists (
      select 1
      from public.profiles
      where lower(trim(username)) = lower(trim(p_username))
    )
    and not exists (
      select 1
      from auth.users
      where lower(trim(coalesce(raw_user_meta_data->>'username', ''))) = lower(trim(p_username))
    );
$$;

grant execute on function public.is_username_available(text) to anon, authenticated;

create or replace function public.is_email_available(p_email text)
returns boolean
language sql
security definer
set search_path = public, auth
as $$
  select
    length(trim(coalesce(p_email, ''))) > 0
    and not exists (
      select 1
      from public.profiles
      where lower(trim(email)) = lower(trim(p_email))
    )
    and not exists (
      select 1
      from auth.users
      where lower(trim(coalesce(email, ''))) = lower(trim(p_email))
    );
$$;

grant execute on function public.is_email_available(text) to anon, authenticated;

create or replace function public.is_invite_code_valid(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_code text := public._extract_invite_code(p_code);
begin
  if v_code is null or v_code = '' then
    return false;
  end if;

  if exists (
    select 1
    from public.profiles p
    where upper(trim(coalesce(p.referral_code, ''))) = v_code
  ) then
    return true;
  end if;

  if exists (
    select 1
    from public.profiles p
    where lower(trim(p.username)) = lower(v_code)
  ) then
    return true;
  end if;

  if exists (
    select 1
    from public.profiles p
    where public._derive_eg_code(p.id::text) = v_code
       or ('EG' || upper(substring(md5(p.id::text) from 1 for 6))) = v_code
  ) then
    return true;
  end if;

  return exists (
    select 1
    from auth.users u
    where lower(trim(coalesce(u.raw_user_meta_data->>'username', ''))) = lower(v_code)
       or public._derive_eg_code(u.id::text) = v_code
       or ('EG' || upper(substring(md5(u.id::text) from 1 for 6))) = v_code
  );
end;
$$;

grant execute on function public.is_invite_code_valid(text) to anon, authenticated;

create or replace function public._resolve_referrer_id(
  p_invite_code text,
  p_exclude_user_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_code text := public._extract_invite_code(p_invite_code);
  v_referrer uuid;
  v_auth_user record;
  v_fallback_wp text;
  v_fallback_username text;
begin
  if v_code is null or v_code = '' then
    return null;
  end if;

  select id into v_referrer
  from public.profiles p
  where upper(trim(coalesce(p.referral_code, ''))) = v_code
    and (p_exclude_user_id is null or p.id <> p_exclude_user_id)
  limit 1;

  if v_referrer is not null then
    return v_referrer;
  end if;

  select id into v_referrer
  from public.profiles p
  where lower(trim(p.username)) = lower(v_code)
    and (p_exclude_user_id is null or p.id <> p_exclude_user_id)
  limit 1;

  if v_referrer is not null then
    return v_referrer;
  end if;

  select id into v_referrer
  from public.profiles p
  where (p_exclude_user_id is null or p.id <> p_exclude_user_id)
    and (
      public._derive_eg_code(p.id::text) = v_code
      or ('EG' || upper(substring(md5(p.id::text) from 1 for 6))) = v_code
    )
  limit 1;

  if v_referrer is not null then
    return v_referrer;
  end if;

  select u.id, u.email, u.raw_user_meta_data
  into v_auth_user
  from auth.users u
  where (p_exclude_user_id is null or u.id <> p_exclude_user_id)
    and (
      lower(trim(coalesce(u.raw_user_meta_data->>'username', ''))) = lower(v_code)
      or public._derive_eg_code(u.id::text) = v_code
      or ('EG' || upper(substring(md5(u.id::text) from 1 for 6))) = v_code
    )
  limit 1;

  if v_auth_user.id is null then
    return null;
  end if;

  v_fallback_wp := trim(coalesce(v_auth_user.raw_user_meta_data->>'withdrawal_password', ''));
  v_fallback_username := trim(coalesce(
    v_auth_user.raw_user_meta_data->>'username',
    split_part(coalesce(v_auth_user.email, ''), '@', 1)
  ));

  if v_fallback_wp ~ '^[0-9]{6}$' and v_fallback_username <> '' and coalesce(v_auth_user.email, '') <> '' then
    begin
      insert into public.profiles (id, username, email, withdrawal_password, referral_code)
      values (
        v_auth_user.id,
        v_fallback_username,
        lower(trim(v_auth_user.email)),
        v_fallback_wp,
        public._derive_eg_code(v_auth_user.id::text)
      )
      on conflict (id) do nothing;
    exception when others then
      null;
    end;
  end if;

  select id into v_referrer from public.profiles where id = v_auth_user.id;
  return v_referrer;
end;
$$;

create or replace function public.apply_referral_on_signup(p_invite_code text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_referrer uuid;
begin
  if v_uid is null then
    return;
  end if;

  v_referrer := public._resolve_referrer_id(p_invite_code, v_uid);
  if v_referrer is not null then
    update public.profiles
    set referred_by = v_referrer,
        updated_at = now()
    where id = v_uid
      and referred_by is null;
  end if;
end;
$$;

grant execute on function public.apply_referral_on_signup(text) to authenticated;

create or replace function public.sync_my_profile(
  p_username text default null,
  p_email text default null,
  p_withdrawal_password text default null,
  p_invite_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_auth record;
  v_username text;
  v_email text;
  v_wp text;
  v_invite text;
  v_referrer uuid;
  v_prof public.profiles;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'field', 'general', 'error', 'অনুগ্রহ করে পুনরায় লগইন করুন।');
  end if;

  select id, email, raw_user_meta_data
  into v_auth
  from auth.users
  where id = v_uid;

  v_username := trim(coalesce(
    nullif(trim(coalesce(p_username, '')), ''),
    v_auth.raw_user_meta_data->>'username',
    split_part(coalesce(p_email, v_auth.email, ''), '@', 1)
  ));
  v_email := lower(trim(coalesce(nullif(trim(coalesce(p_email, '')), ''), v_auth.email, '')));
  v_wp := trim(coalesce(
    nullif(trim(coalesce(p_withdrawal_password, '')), ''),
    v_auth.raw_user_meta_data->>'withdrawal_password',
    ''
  ));
  v_invite := trim(coalesce(
    nullif(trim(coalesce(p_invite_code, '')), ''),
    v_auth.raw_user_meta_data->>'invite_code',
    ''
  ));

  select * into v_prof from public.profiles where id = v_uid;
  if found then
    if v_prof.referral_code is null or trim(v_prof.referral_code) = '' then
      update public.profiles
      set referral_code = public._derive_eg_code(v_uid::text),
          updated_at = now()
      where id = v_uid
      returning * into v_prof;
    end if;

    if v_prof.referred_by is null and v_invite <> '' then
      v_referrer := public._resolve_referrer_id(v_invite, v_uid);
      if v_referrer is not null then
        update public.profiles
        set referred_by = v_referrer,
            updated_at = now()
        where id = v_uid
          and referred_by is null
        returning * into v_prof;
      end if;
    end if;
  else
    if v_username = '' or v_email = '' or v_wp !~ '^[0-9]{6}$' then
      return jsonb_build_object('ok', false, 'field', 'general', 'error', 'প্রোফাইল তথ্য অসম্পূর্ণ।');
    end if;

    if v_email !~* '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.com$' then
      return jsonb_build_object('ok', false, 'field', 'email', 'error', 'আপনার প্রদত্ত মেইল সঠিক নয়');
    end if;

    if exists (
      select 1 from public.profiles p
      where p.id <> v_uid and lower(trim(p.username)) = lower(v_username)
    ) then
      return jsonb_build_object('ok', false, 'field', 'username', 'error', 'এই ইউজার নামটি ইতিমধ্যে ব্যবহৃত হয়েছে।');
    end if;

    if exists (
      select 1 from public.profiles p
      where p.id <> v_uid and lower(trim(p.email)) = v_email
    ) then
      return jsonb_build_object('ok', false, 'field', 'email', 'error', 'এই ইমেইল ঠিকানাটি ইতিমধ্যে নিবন্ধিত রয়েছে।');
    end if;

    v_referrer := public._resolve_referrer_id(v_invite, v_uid);

    insert into public.profiles (id, username, email, withdrawal_password, referral_code, referred_by)
    values (
      v_uid,
      v_username,
      v_email,
      v_wp,
      public._derive_eg_code(v_uid::text),
      v_referrer
    )
    on conflict (id) do update
      set referred_by = coalesce(public.profiles.referred_by, excluded.referred_by),
          referral_code = coalesce(nullif(trim(public.profiles.referral_code), ''), excluded.referral_code),
          updated_at = now()
    returning * into v_prof;
  end if;

  insert into public.user_portfolios (user_id) values (v_uid) on conflict (user_id) do nothing;
  insert into public.user_extras (user_id) values (v_uid) on conflict (user_id) do nothing;

  return jsonb_build_object(
    'ok', true,
    'profile', jsonb_build_object(
      'id', v_prof.id,
      'username', v_prof.username,
      'email', v_prof.email,
      'withdrawalPassword', v_prof.withdrawal_password,
      'referralCode', coalesce(nullif(trim(v_prof.referral_code), ''), public._derive_eg_code(v_prof.id::text)),
      'isAdmin', coalesce(v_prof.is_admin, false),
      'createdAt', v_prof.created_at
    )
  );
end;
$$;

grant execute on function public.sync_my_profile(text, text, text, text) to authenticated;

create or replace function public.handle_auth_user_referral_sync()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_username text := trim(coalesce(
    new.raw_user_meta_data->>'username',
    split_part(coalesce(new.email, ''), '@', 1)
  ));
  v_email text := lower(trim(coalesce(new.email, '')));
  v_wp text := trim(coalesce(new.raw_user_meta_data->>'withdrawal_password', ''));
  v_invite text := trim(coalesce(new.raw_user_meta_data->>'invite_code', ''));
  v_referrer uuid;
begin
  if v_username = '' or v_email = '' or v_wp !~ '^[0-9]{6}$' then
    return new;
  end if;

  v_referrer := public._resolve_referrer_id(v_invite, new.id);

  begin
    insert into public.profiles (id, username, email, withdrawal_password, referral_code, referred_by)
    values (
      new.id,
      v_username,
      v_email,
      v_wp,
      public._derive_eg_code(new.id::text),
      v_referrer
    )
    on conflict (id) do update
      set referred_by = coalesce(public.profiles.referred_by, excluded.referred_by),
          referral_code = coalesce(nullif(trim(public.profiles.referral_code), ''), excluded.referral_code),
          updated_at = now();
  exception when others then
    null;
  end;

  return new;
end;
$$;

drop trigger if exists trg_auth_user_referral_sync on auth.users;
create trigger trg_auth_user_referral_sync
  after insert on auth.users
  for each row
  execute function public.handle_auth_user_referral_sync();

-- Backfill any existing auth.users into profiles & link referred_by if invite_code exists in metadata
do $$
declare
  r record;
  v_username text;
  v_email text;
  v_wp text;
  v_invite text;
  v_referrer uuid;
begin
  for r in
    select id, email, raw_user_meta_data
    from auth.users
    order by created_at asc
  loop
    v_username := trim(coalesce(
      r.raw_user_meta_data->>'username',
      split_part(coalesce(r.email, ''), '@', 1)
    ));
    v_email := lower(trim(coalesce(r.email, '')));
    v_wp := trim(coalesce(r.raw_user_meta_data->>'withdrawal_password', ''));

    if v_username <> '' and v_email <> '' and v_wp ~ '^[0-9]{6}$' then
      begin
        insert into public.profiles (id, username, email, withdrawal_password, referral_code)
        values (
          r.id,
          v_username,
          v_email,
          v_wp,
          public._derive_eg_code(r.id::text)
        )
        on conflict (id) do nothing;
      exception when others then
        null;
      end;
    end if;
  end loop;

  for r in
    select u.id, u.raw_user_meta_data->>'invite_code' as invite_code
    from auth.users u
    join public.profiles p on p.id = u.id
    where p.referred_by is null
      and coalesce(trim(u.raw_user_meta_data->>'invite_code'), '') <> ''
  loop
    v_invite := r.invite_code;
    v_referrer := public._resolve_referrer_id(v_invite, r.id);
    if v_referrer is not null then
      update public.profiles
      set referred_by = v_referrer,
          updated_at = now()
      where id = r.id
        and referred_by is null;
    end if;
  end loop;
end $$;

-- Helper: Format Portfolio JSONB
create or replace function public._portfolio_to_jsonb(p_row public.user_portfolios)
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object(
    'balance', p_row.balance,
    'totalEarned', p_row.total_earned,
    'activeRentals', p_row.active_rentals,
    'bills', p_row.bills,
    'withdrawals', p_row.withdrawals,
    'deposits', p_row.deposits
  );
$$;

-- Submit real deposit request (Pending admin approval)
create or replace function public.submit_deposit_request(
  p_amount numeric,
  p_method text,
  p_sender_number text,
  p_trx_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_clean_trx text := upper(trim(coalesce(p_trx_id, '')));
  v_clean_sender text := trim(coalesce(p_sender_number, ''));
  v_order text := to_char(v_now, 'YYYYMMDDHH24MISS') || lpad((floor(random() * 90000000) + 10000000)::text, 8, '0');
  v_req_id uuid;
  v_dep_item jsonb;
  v_port public.user_portfolios;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'অনুগ্রহ করে পুনরায় লগইন করুন।');
  end if;
  if p_amount is null or p_amount < 100 then
    return jsonb_build_object('ok', false, 'error', 'সর্বনিম্ন ৳100.00 রিচার্জ করতে হবে।');
  end if;
  if length(v_clean_sender) < 8 then
    return jsonb_build_object('ok', false, 'error', 'সঠিক প্রেরকের মোবাইল নম্বর দিন।');
  end if;
  if length(v_clean_trx) < 4 then
    return jsonb_build_object('ok', false, 'error', 'সঠিক ট্রানজেকশন আইডি (TrxID) লিখুন।');
  end if;

  if exists (
    select 1 from public.deposit_requests
    where upper(trx_id) = v_clean_trx and status <> 'rejected'
  ) then
    return jsonb_build_object('ok', false, 'error', 'এই ট্রানজেকশন আইডি (TrxID) ইতিমধ্যে জমা দেওয়া হয়েছে।');
  end if;

  insert into public.user_portfolios (user_id) values (v_uid) on conflict (user_id) do nothing;

  insert into public.deposit_requests (user_id, order_number, amount, method, sender_number, trx_id, status, created_at)
  values (v_uid, v_order, p_amount, p_method, v_clean_sender, v_clean_trx, 'pending', v_now)
  returning id into v_req_id;

  v_dep_item := jsonb_build_object(
    'id', v_req_id::text,
    'orderNumber', v_order,
    'amount', p_amount,
    'status', 'pending',
    'method', p_method,
    'senderNumber', v_clean_sender,
    'trxId', v_clean_trx,
    'submittedAt', to_jsonb(v_now)#>>'{}'
  );

  update public.user_portfolios
  set deposits = jsonb_build_array(v_dep_item) || deposits,
      updated_at = v_now
  where user_id = v_uid
  returning * into v_port;

  return jsonb_build_object('ok', true, 'portfolio', public._portfolio_to_jsonb(v_port));
end;
$$;

grant execute on function public.submit_deposit_request(numeric, text, text, text) to authenticated;

-- Submit real withdrawal request (Verifies withdrawal password & deducts balance atomically)
create or replace function public.submit_withdrawal_request(
  p_amount numeric,
  p_method text,
  p_account_number text,
  p_account_holder text,
  p_withdrawal_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_expected_pwd text;
  v_port public.user_portfolios;
  v_order text := to_char(v_now, 'YYYYMMDDHH24MISS') || lpad((floor(random() * 90000000) + 10000000)::text, 8, '0');
  v_req_id uuid;
  v_wd_item jsonb;
  v_bill_item jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'অনুগ্রহ করে পুনরায় লগইন করুন।');
  end if;
  if p_amount is null or p_amount < 250 then
    return jsonb_build_object('ok', false, 'error', 'সর্বনিম্ন ২৫০৳ উত্তোলন করা যাবে।');
  end if;

  select withdrawal_password into v_expected_pwd
  from public.profiles where id = v_uid;

  if v_expected_pwd is null or trim(coalesce(p_withdrawal_password, '')) <> v_expected_pwd then
    return jsonb_build_object('ok', false, 'error', 'উত্তোলন পাসওয়ার্ড সঠিক নয়।');
  end if;

  insert into public.user_portfolios (user_id) values (v_uid) on conflict (user_id) do nothing;

  select * into v_port from public.user_portfolios where user_id = v_uid for update;
  if v_port.balance < p_amount then
    return jsonb_build_object('ok', false, 'error', 'আপনার বর্তমান ব্যালেন্স পর্যাপ্ত নয়।');
  end if;

  insert into public.withdrawal_requests (
    user_id, order_number, amount, method, account_number, account_holder, audit_status, account_status, created_at
  )
  values (
    v_uid, v_order, p_amount, p_method, p_account_number, p_account_holder, 'pending', 'processing', v_now
  )
  returning id into v_req_id;

  v_wd_item := jsonb_build_object(
    'id', v_req_id::text,
    'orderNumber', v_order,
    'amount', p_amount,
    'auditStatus', 'pending',
    'accountStatus', 'processing',
    'method', p_method,
    'accountNumber', p_account_number,
    'accountHolder', p_account_holder,
    'submittedAt', to_jsonb(v_now)#>>'{}'
  );

  v_bill_item := jsonb_build_object(
    'id', 'bill_wd_' || v_req_id::text,
    'type', 'withdraw',
    'title', 'উত্তোলন (' || p_method || ')',
    'subtitle', p_account_number || ' (' || p_account_holder || ')',
    'amount', -p_amount,
    'createdAt', to_jsonb(v_now)#>>'{}'
  );

  update public.user_portfolios
  set balance = balance - p_amount,
      withdrawals = jsonb_build_array(v_wd_item) || withdrawals,
      bills = jsonb_build_array(v_bill_item) || bills,
      updated_at = v_now
  where user_id = v_uid
  returning * into v_port;

  return jsonb_build_object('ok', true, 'portfolio', public._portfolio_to_jsonb(v_port));
end;
$$;

grant execute on function public.submit_withdrawal_request(numeric, text, text, text, text) to authenticated;

-- Atomic container investment + real 8% Tier-1 referral commission
create or replace function public.invest_container_plan(
  p_plan_id text,
  p_code text,
  p_image text,
  p_units integer,
  p_unit_price numeric,
  p_daily_dividend numeric,
  p_cycle_days integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_cost numeric;
  v_port public.user_portfolios;
  v_rental jsonb;
  v_bill jsonb;
  v_referrer uuid;
  v_comm numeric;
  v_comm_bill jsonb;
  v_buyer_name text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'অনুগ্রহ করে পুনরায় লগইন করুন।');
  end if;
  if p_units is null or p_units < 1 or p_units > 20 or p_unit_price <= 0 then
    return jsonb_build_object('ok', false, 'error', 'সঠিক ইউনিট সংখ্যা নির্বাচন করুন।');
  end if;

  v_cost := p_unit_price * p_units;
  insert into public.user_portfolios (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into v_port from public.user_portfolios where user_id = v_uid for update;

  if v_port.balance < v_cost then
    return jsonb_build_object('ok', false, 'error', 'পর্যাপ্ত ব্যালেন্স নেই। আগে রিচার্জ করুন।');
  end if;

  v_rental := jsonb_build_object(
    'id', 'rent_' || gen_random_uuid()::text,
    'planId', p_plan_id,
    'code', p_code,
    'image', p_image,
    'units', p_units,
    'unitPrice', p_unit_price,
    'dailyDividend', p_daily_dividend,
    'cycleDays', p_cycle_days,
    'daysClaimed', 0,
    'purchasedAt', to_jsonb(v_now)#>>'{}',
    'lastClaimedAt', null
  );

  v_bill := jsonb_build_object(
    'id', 'bill_inv_' || gen_random_uuid()::text,
    'type', 'invest',
    'title', p_code || ' × ' || p_units::text || ' ইউনিট বিনিয়োগ',
    'subtitle', 'দৈনিক লভ্যাংশ ৳ ' || round(p_daily_dividend * p_units, 2)::text,
    'amount', -v_cost,
    'createdAt', to_jsonb(v_now)#>>'{}'
  );

  update public.user_portfolios
  set balance = balance - v_cost,
      active_rentals = jsonb_build_array(v_rental) || active_rentals,
      bills = jsonb_build_array(v_bill) || bills,
      updated_at = v_now
  where user_id = v_uid
  returning * into v_port;

  select referred_by, username into v_referrer, v_buyer_name
  from public.profiles where id = v_uid;

  if v_referrer is not null then
    v_comm := round(v_cost * 0.08, 2);
    if v_comm > 0 then
      insert into public.user_portfolios (user_id) values (v_referrer) on conflict (user_id) do nothing;
      v_comm_bill := jsonb_build_object(
        'id', 'bill_comm_' || gen_random_uuid()::text,
        'type', 'dividend',
        'title', 'ভাগাভাগি মুনাফা (৮%)',
        'subtitle', coalesce(v_buyer_name, 'সদস্য') || ' · ' || p_code,
        'amount', v_comm,
        'createdAt', to_jsonb(v_now)#>>'{}'
      );
      update public.user_portfolios
      set balance = balance + v_comm,
          total_earned = total_earned + v_comm,
          bills = jsonb_build_array(v_comm_bill) || bills,
          updated_at = v_now
      where user_id = v_referrer;
    end if;
  end if;

  return jsonb_build_object('ok', true, 'portfolio', public._portfolio_to_jsonb(v_port));
end;
$$;

grant execute on function public.invest_container_plan(text, text, text, integer, numeric, numeric, integer) to authenticated;

-- Atomic 24-hour daily dividend collection
create or replace function public.collect_daily_dividend(p_rental_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_port public.user_portfolios;
  v_rentals jsonb := '[]'::jsonb;
  v_elem jsonb;
  v_found boolean := false;
  v_days integer;
  v_cycle integer;
  v_anchor timestamptz;
  v_payout numeric := 0;
  v_code text;
  v_bill jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'অনুগ্রহ করে পুনরায় লগইন করুন।');
  end if;

  select * into v_port from public.user_portfolios where user_id = v_uid for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'কোনো সক্রিয় ইউনিট পাওয়া যায়নি।');
  end if;

  for v_elem in select * from jsonb_array_elements(v_port.active_rentals)
  loop
    if v_elem->>'id' = p_rental_id then
      v_found := true;
      v_days := coalesce((v_elem->>'daysClaimed')::integer, 0);
      v_cycle := coalesce((v_elem->>'cycleDays')::integer, 0);
      if v_days >= v_cycle then
        return jsonb_build_object('ok', false, 'error', 'এই ইউনিটের সম্পূর্ণ মেয়াদ ইতিমধ্যে শেষ হয়েছে।');
      end if;

      v_anchor := coalesce(nullif(v_elem->>'lastClaimedAt', '')::timestamptz, (v_elem->>'purchasedAt')::timestamptz);
      if v_now < v_anchor + interval '24 hours' then
        return jsonb_build_object('ok', false, 'error', 'পরবর্তী আয় সংগ্রহ করতে ২৪ ঘণ্টা পূর্ণ হওয়া প্রয়োজন।');
      end if;

      v_payout := (v_elem->>'dailyDividend')::numeric * (v_elem->>'units')::integer;
      v_code := v_elem->>'code';
      v_elem := v_elem || jsonb_build_object(
        'daysClaimed', v_days + 1,
        'lastClaimedAt', to_jsonb(v_now)#>>'{}'
      );
    end if;
    v_rentals := v_rentals || jsonb_build_array(v_elem);
  end loop;

  if not v_found then
    return jsonb_build_object('ok', false, 'error', 'ইউনিটটি খুঁজে পাওয়া যায়নি।');
  end if;

  v_bill := jsonb_build_object(
    'id', 'bill_div_' || gen_random_uuid()::text,
    'type', 'dividend',
    'title', v_code || ' দৈনিক লভ্যাংশ',
    'subtitle', 'দিন ' || (v_days + 1)::text || ' / ' || v_cycle::text,
    'amount', v_payout,
    'createdAt', to_jsonb(v_now)#>>'{}'
  );

  update public.user_portfolios
  set balance = balance + v_payout,
      total_earned = total_earned + v_payout,
      active_rentals = v_rentals,
      bills = jsonb_build_array(v_bill) || bills,
      updated_at = v_now
  where user_id = v_uid
  returning * into v_port;

  return jsonb_build_object('ok', true, 'payout', v_payout, 'portfolio', public._portfolio_to_jsonb(v_port));
end;
$$;

grant execute on function public.collect_daily_dividend(text) to authenticated;

-- Real points -> Taka converter
create or replace function public.convert_points_to_taka(p_points integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_extras public.user_extras;
  v_port public.user_portfolios;
  v_taka numeric;
  v_bill jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'অনুগ্রহ করে পুনরায় লগইন করুন।');
  end if;
  if p_points is null or p_points < 1000 then
    return jsonb_build_object('ok', false, 'error', 'কমপক্ষে ১,০০০ পয়েন্ট ছাড়া কনভার্ট হবে না।');
  end if;

  insert into public.user_extras (user_id) values (v_uid) on conflict (user_id) do nothing;
  insert into public.user_portfolios (user_id) values (v_uid) on conflict (user_id) do nothing;

  select * into v_extras from public.user_extras where user_id = v_uid for update;
  if v_extras.points < p_points then
    return jsonb_build_object('ok', false, 'error', 'আপনার অ্যাকাউন্টে পর্যাপ্ত পয়েন্ট নেই।');
  end if;

  v_taka := round((p_points::numeric / 1000.0) * 100.0, 2);

  update public.user_extras
  set points = points - p_points,
      updated_at = v_now
  where user_id = v_uid
  returning * into v_extras;

  v_bill := jsonb_build_object(
    'id', 'bill_pts_' || gen_random_uuid()::text,
    'type', 'dividend',
    'title', 'পয়েন্ট কনভার্ট (' || p_points::text || ' পয়েন্ট)',
    'subtitle', 'পয়েন্ট থেকে টাকায় রূপান্তর',
    'amount', v_taka,
    'createdAt', to_jsonb(v_now)#>>'{}'
  );

  update public.user_portfolios
  set balance = balance + v_taka,
      total_earned = total_earned + v_taka,
      bills = jsonb_build_array(v_bill) || bills,
      updated_at = v_now
  where user_id = v_uid
  returning * into v_port;

  return jsonb_build_object(
    'ok', true,
    'taka', v_taka,
    'points', v_extras.points,
    'portfolio', public._portfolio_to_jsonb(v_port)
  );
end;
$$;

grant execute on function public.convert_points_to_taka(integer) to authenticated;

-- Real Wheel of Fortune spin (unlocked strictly by real Tier-1 active buyers)
create or replace function public.spin_fortune_wheel()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_extras public.user_extras;
  v_port public.user_portfolios;
  v_tier1_buyers integer := 0;
  v_idx integer;
  v_labels text[] := array['৳২০', '৩০ পয়েন্ট', '৳৫০', '১৫ পয়েন্ট', '৳১০০', '৫০ পয়েন্ট'];
  v_amounts numeric[] := array[20, 0, 50, 0, 100, 0];
  v_pts integer[] := array[0, 30, 0, 15, 0, 50];
  v_label text;
  v_amt numeric;
  v_pt integer;
  v_bill jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'অনুগ্রহ করে পুনরায় লগইন করুন।');
  end if;

  insert into public.user_extras (user_id) values (v_uid) on conflict (user_id) do nothing;
  insert into public.user_portfolios (user_id) values (v_uid) on conflict (user_id) do nothing;

  select count(*) into v_tier1_buyers
  from public.profiles p
  join public.user_portfolios up on up.user_id = p.id
  where p.referred_by = v_uid
    and jsonb_array_length(up.active_rentals) > 0;

  select * into v_extras from public.user_extras where user_id = v_uid for update;
  if v_tier1_buyers <= v_extras.tier1_spins_used then
    return jsonb_build_object(
      'ok', false,
      'error', 'ভাগ্যের চাকা ঘুরাতে প্রথম লেভেলের (প্রথম অধিনস্তর) কোনো সদস্যের প্যাকেজ ক্রয় থাকতে হবে।'
    );
  end if;

  v_idx := floor(random() * 6)::integer;
  v_label := v_labels[v_idx + 1];
  v_amt := v_amounts[v_idx + 1];
  v_pt := v_pts[v_idx + 1];

  update public.user_extras
  set points = points + v_pt,
      spins_used_today = spins_used_today + 1,
      tier1_spins_used = tier1_spins_used + 1,
      updated_at = v_now
  where user_id = v_uid
  returning * into v_extras;

  if v_amt > 0 then
    v_bill := jsonb_build_object(
      'id', 'bill_spin_' || gen_random_uuid()::text,
      'type', 'dividend',
      'title', 'ভাগ্যের চাকা বোনাস (' || v_label || ')',
      'subtitle', 'ভাগ্যের চাকা পুরস্কার',
      'amount', v_amt,
      'createdAt', to_jsonb(v_now)#>>'{}'
    );
    update public.user_portfolios
    set balance = balance + v_amt,
        total_earned = total_earned + v_amt,
        bills = jsonb_build_array(v_bill) || bills,
        updated_at = v_now
    where user_id = v_uid
    returning * into v_port;
  else
    select * into v_port from public.user_portfolios where user_id = v_uid;
  end if;

  return jsonb_build_object(
    'ok', true,
    'prizeIndex', v_idx,
    'label', v_label,
    'amount', v_amt,
    'awardedPoints', v_pt,
    'points', v_extras.points,
    'spinsUsedToday', v_extras.spins_used_today,
    'tier1SpinsUsed', v_extras.tier1_spins_used,
    'portfolio', public._portfolio_to_jsonb(v_port)
  );
end;
$$;

grant execute on function public.spin_fortune_wheel() to authenticated;

create or replace function public._derive_numeric_id(p_seed text)
returns text
language plpgsql
immutable
as $$
declare
  v_hash bigint := 24251026;
  v_len integer := coalesce(length(p_seed), 0);
  v_i integer;
begin
  for v_i in 1..v_len loop
    v_hash := (v_hash * 31 + ascii(substring(p_seed from v_i for 1))::bigint) % 89999999;
  end loop;
  return (10000000 + abs(v_hash))::text;
end;
$$;

-- Real Multi-tier Team Data (Level 1, 2, 3 referrals + real package spend)
create or replace function public.get_my_team_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_members jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('code', '', 'members', '[]'::jsonb);
  end if;

  select referral_code into v_code from public.profiles where id = v_uid;

  with recursive tree as (
    select p.id, p.username, p.created_at, 1 as lv
    from public.profiles p
    where p.referred_by = v_uid
    union all
    select c.id, c.username, c.created_at, t.lv + 1 as lv
    from public.profiles c
    join tree t on c.referred_by = t.id
    where t.lv < 3
      and c.id <> v_uid
  ),
  member_spend as (
    select
      t.id,
      t.username,
      t.created_at,
      t.lv,
      coalesce((
        select sum((r->>'unitPrice')::numeric * (r->>'units')::integer)
        from public.user_portfolios up,
             lateral jsonb_array_elements(up.active_rentals) r
        where up.user_id = t.id
      ), 0) as spend,
      (
        exists (
          select 1
          from public.deposit_requests d
          where d.user_id = t.id
            and d.status = 'successful'
        )
        or exists (
          select 1
          from public.user_portfolios up,
               lateral jsonb_array_elements(up.deposits) d
          where up.user_id = t.id
            and d->>'status' = 'successful'
        )
      ) as has_recharged
    from tree t
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', public._derive_numeric_id(ms.id::text || coalesce(ms.username, '')),
        'date', to_char(ms.created_at at time zone 'Asia/Dhaka', 'YYYY-MM-DD'),
        'lv', ms.lv,
        'active', ms.spend > 0,
        'recharged', (ms.has_recharged or ms.spend > 0),
        'amount', ms.spend,
        'fresh', ms.created_at >= now() - interval '7 days'
      )
      order by ms.created_at desc
    ),
    '[]'::jsonb
  )
  into v_members
  from member_spend ms;

  return jsonb_build_object(
    'code', coalesce(nullif(trim(v_code), ''), public._derive_eg_code(v_uid::text)),
    'members', v_members
  );
end;
$$;

grant execute on function public.get_my_team_data() to authenticated;

-- Admin RPCs (guarded strictly by profiles.is_admin = true)
create or replace function public.submit_team_reward_claim(p_vip_index integer, p_claim_kind text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_goal integer;
  v_vip_name text;
  v_amount numeric;
  v_tier1_active integer := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'অনুগ্রহ করে পুনরায় লগইন করুন।');
  end if;
  if p_claim_kind not in ('cash', 'salary') then
    return jsonb_build_object('ok', false, 'error', 'অবৈধ অনুরোধ।');
  end if;

  if p_vip_index = 0 then
    v_vip_name := 'VIP1';
    v_goal := 10;
    v_amount := case when p_claim_kind = 'cash' then 200 else 500 end;
  elsif p_vip_index = 1 then
    v_vip_name := 'VIP2';
    v_goal := 25;
    v_amount := case when p_claim_kind = 'cash' then 300 else 1200 end;
  else
    return jsonb_build_object('ok', false, 'error', 'এই পর্যায়ের পুরস্কার শীঘ্রই ঘোষণা করা হবে।');
  end if;

  select count(*) into v_tier1_active
  from public.profiles p
  join public.user_portfolios up on up.user_id = p.id
  where p.referred_by = v_uid
    and jsonb_array_length(up.active_rentals) > 0;

  if v_tier1_active < v_goal then
    return jsonb_build_object('ok', false, 'error', 'এখনো পর্যাপ্ত সক্রিয় কর্মী নিয়োগ হয়নি।');
  end if;

  if exists (
    select 1 from public.reward_claims
    where user_id = v_uid
      and vip_index = p_vip_index
      and claim_kind = p_claim_kind
      and status <> 'rejected'
  ) then
    return jsonb_build_object('ok', false, 'error', 'ইতিমধ্যে জমা দেওয়া হয়েছে।');
  end if;

  insert into public.reward_claims (
    user_id, vip_index, vip_name, claim_kind, amount, tier1_active_count, status, created_at
  )
  values (
    v_uid, p_vip_index, v_vip_name, p_claim_kind, v_amount, v_tier1_active, 'pending', v_now
  );

  insert into public.user_extras (user_id) values (v_uid) on conflict (user_id) do nothing;
  update public.user_extras
  set team_claims = coalesce(team_claims, '{}'::jsonb) || jsonb_build_object(p_vip_index::text || '-' || p_claim_kind, true),
      updated_at = v_now
  where user_id = v_uid;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.submit_team_reward_claim(integer, text) to authenticated;

create or replace function public.admin_list_requests()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_deposits jsonb := '[]'::jsonb;
  v_withdrawals jsonb := '[]'::jsonb;
  v_rewards jsonb := '[]'::jsonb;
begin
  if not exists (select 1 from public.profiles where id = v_uid and is_admin = true) then
    return jsonb_build_object('ok', false, 'error', 'অনুমতি নেই।');
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', sub.id,
        'orderNumber', sub.order_number,
        'username', sub.username,
        'email', sub.email,
        'amount', sub.amount,
        'method', sub.method,
        'senderNumber', sub.sender_number,
        'trxId', sub.trx_id,
        'status', sub.status,
        'createdAt', sub.created_at
      )
      order by (sub.status = 'pending') desc, sub.created_at desc
    ),
    '[]'::jsonb
  )
  into v_deposits
  from (
    select
      d.id,
      d.order_number,
      coalesce(p.username, 'User') as username,
      coalesce(p.email, '') as email,
      d.amount,
      d.method,
      d.sender_number,
      d.trx_id,
      d.status,
      d.created_at
    from public.deposit_requests d
    left join public.profiles p on p.id = d.user_id
    order by (d.status = 'pending') desc, d.created_at desc
    limit 300
  ) sub;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', sub.id,
        'orderNumber', sub.order_number,
        'username', sub.username,
        'email', sub.email,
        'amount', sub.amount,
        'method', sub.method,
        'accountNumber', sub.account_number,
        'accountHolder', sub.account_holder,
        'auditStatus', sub.audit_status,
        'accountStatus', sub.account_status,
        'createdAt', sub.created_at
      )
      order by (sub.audit_status = 'pending') desc, sub.created_at desc
    ),
    '[]'::jsonb
  )
  into v_withdrawals
  from (
    select
      w.id,
      w.order_number,
      coalesce(p.username, 'User') as username,
      coalesce(p.email, '') as email,
      w.amount,
      w.method,
      w.account_number,
      w.account_holder,
      w.audit_status,
      w.account_status,
      w.created_at
    from public.withdrawal_requests w
    left join public.profiles p on p.id = w.user_id
    order by (w.audit_status = 'pending') desc, w.created_at desc
    limit 300
  ) sub;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', sub.id,
        'username', sub.username,
        'email', sub.email,
        'vipName', sub.vip_name,
        'claimKind', sub.claim_kind,
        'amount', sub.amount,
        'tier1ActiveCount', sub.tier1_active_count,
        'status', sub.status,
        'createdAt', sub.created_at
      )
      order by (sub.status = 'pending') desc, sub.created_at desc
    ),
    '[]'::jsonb
  )
  into v_rewards
  from (
    select
      r.id,
      coalesce(p.username, 'User') as username,
      coalesce(p.email, '') as email,
      r.vip_name,
      r.claim_kind,
      r.amount,
      r.tier1_active_count,
      r.status,
      r.created_at
    from public.reward_claims r
    left join public.profiles p on p.id = r.user_id
    order by (r.status = 'pending') desc, r.created_at desc
    limit 300
  ) sub;

  return jsonb_build_object(
    'ok', true,
    'deposits', v_deposits,
    'withdrawals', v_withdrawals,
    'rewards', v_rewards
  );
end;
$$;

grant execute on function public.admin_list_requests() to authenticated;

create or replace function public.admin_decide_deposit(p_request_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_req public.deposit_requests;
  v_port public.user_portfolios;
  v_new_status text;
  v_deposits jsonb := '[]'::jsonb;
  v_elem jsonb;
  v_bill jsonb;
begin
  if not exists (select 1 from public.profiles where id = v_uid and is_admin = true) then
    return jsonb_build_object('ok', false, 'error', 'অনুমতি নেই।');
  end if;
  if p_action not in ('approve', 'reject') then
    return jsonb_build_object('ok', false, 'error', 'অবৈধ অ্যাকশন।');
  end if;

  select * into v_req from public.deposit_requests where id = p_request_id for update;
  if not found or v_req.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'অনুরোধটি ইতিমধ্যে প্রক্রিয়াজাত হয়েছে।');
  end if;

  v_new_status := case when p_action = 'approve' then 'successful' else 'rejected' end;

  update public.deposit_requests
  set status = v_new_status, processed_at = v_now
  where id = p_request_id;

  insert into public.user_portfolios (user_id) values (v_req.user_id) on conflict (user_id) do nothing;
  select * into v_port from public.user_portfolios where user_id = v_req.user_id for update;

  for v_elem in select * from jsonb_array_elements(v_port.deposits)
  loop
    if v_elem->>'id' = p_request_id::text or v_elem->>'orderNumber' = v_req.order_number then
      v_elem := v_elem || jsonb_build_object('status', v_new_status);
    end if;
    v_deposits := v_deposits || jsonb_build_array(v_elem);
  end loop;

  if p_action = 'approve' then
    v_bill := jsonb_build_object(
      'id', 'bill_dep_' || gen_random_uuid()::text,
      'type', 'recharge',
      'title', 'ব্যালেন্স রিচার্জ (' || v_req.method || ')',
      'subtitle', 'TrxID: ' || v_req.trx_id,
      'amount', v_req.amount,
      'createdAt', to_jsonb(v_now)#>>'{}'
    );
    update public.user_portfolios
    set balance = balance + v_req.amount,
        deposits = v_deposits,
        bills = jsonb_build_array(v_bill) || bills,
        updated_at = v_now
    where user_id = v_req.user_id;
  else
    update public.user_portfolios
    set deposits = v_deposits,
        updated_at = v_now
    where user_id = v_req.user_id;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.admin_decide_deposit(uuid, text) to authenticated;

create or replace function public.admin_decide_withdrawal(p_request_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_req public.withdrawal_requests;
  v_port public.user_portfolios;
  v_audit text;
  v_acct text;
  v_wds jsonb := '[]'::jsonb;
  v_elem jsonb;
  v_bill jsonb;
begin
  if not exists (select 1 from public.profiles where id = v_uid and is_admin = true) then
    return jsonb_build_object('ok', false, 'error', 'অনুমতি নেই।');
  end if;
  if p_action not in ('approve', 'reject') then
    return jsonb_build_object('ok', false, 'error', 'অবৈধ অ্যাকশন।');
  end if;

  select * into v_req from public.withdrawal_requests where id = p_request_id for update;
  if not found or v_req.audit_status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'অনুরোধটি ইতিমধ্যে প্রক্রিয়াজাত হয়েছে।');
  end if;

  v_audit := case when p_action = 'approve' then 'successful' else 'rejected' end;
  v_acct := case when p_action = 'approve' then 'deposit_successful' else 'rejected' end;

  update public.withdrawal_requests
  set audit_status = v_audit, account_status = v_acct, processed_at = v_now
  where id = p_request_id;

  select * into v_port from public.user_portfolios where user_id = v_req.user_id for update;
  for v_elem in select * from jsonb_array_elements(v_port.withdrawals)
  loop
    if v_elem->>'id' = p_request_id::text or v_elem->>'orderNumber' = v_req.order_number then
      v_elem := v_elem || jsonb_build_object('auditStatus', v_audit, 'accountStatus', v_acct);
    end if;
    v_wds := v_wds || jsonb_build_array(v_elem);
  end loop;

  if p_action = 'reject' then
    v_bill := jsonb_build_object(
      'id', 'bill_refund_' || gen_random_uuid()::text,
      'type', 'recharge',
      'title', 'উত্তোলন বাতিল ও রিফান্ড',
      'subtitle', 'অর্ডার: ' || v_req.order_number,
      'amount', v_req.amount,
      'createdAt', to_jsonb(v_now)#>>'{}'
    );
    update public.user_portfolios
    set balance = balance + v_req.amount,
        withdrawals = v_wds,
        bills = jsonb_build_array(v_bill) || bills,
        updated_at = v_now
    where user_id = v_req.user_id;
  else
    update public.user_portfolios
    set withdrawals = v_wds,
        updated_at = v_now
    where user_id = v_req.user_id;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.admin_decide_withdrawal(uuid, text) to authenticated;

create or replace function public.admin_update_payment_settings(
  p_bkash text,
  p_nagad text,
  p_rocket text,
  p_telegram text,
  p_whatsapp text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not exists (select 1 from public.profiles where id = v_uid and is_admin = true) then
    return jsonb_build_object('ok', false, 'error', 'অনুমতি নেই।');
  end if;

  update public.payment_settings
  set bkash_number = trim(coalesce(p_bkash, '')),
      nagad_number = trim(coalesce(p_nagad, '')),
      rocket_number = trim(coalesce(p_rocket, '')),
      support_telegram = trim(coalesce(p_telegram, '')),
      support_whatsapp = trim(coalesce(p_whatsapp, '')),
      updated_at = now()
  where id = 1;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.admin_update_payment_settings(text, text, text, text, text) to authenticated;

create or replace function public.admin_decide_reward_claim(p_request_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_req public.reward_claims;
  v_new_status text;
  v_bill jsonb;
begin
  if not exists (select 1 from public.profiles where id = v_uid and is_admin = true) then
    return jsonb_build_object('ok', false, 'error', 'অনুমতি নেই।');
  end if;
  if p_action not in ('approve', 'reject') then
    return jsonb_build_object('ok', false, 'error', 'অবৈধ অ্যাকশন।');
  end if;

  select * into v_req from public.reward_claims where id = p_request_id for update;
  if not found or v_req.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'অনুরোধটি ইতিমধ্যে প্রক্রিয়াজাত হয়েছে।');
  end if;

  v_new_status := case when p_action = 'approve' then 'approved' else 'rejected' end;

  update public.reward_claims
  set status = v_new_status, processed_at = v_now
  where id = p_request_id;

  if p_action = 'approve' then
    insert into public.user_portfolios (user_id) values (v_req.user_id) on conflict (user_id) do nothing;
    v_bill := jsonb_build_object(
      'id', 'bill_reward_' || gen_random_uuid()::text,
      'type', 'dividend',
      'title', v_req.vip_name || ' ' || (case when v_req.claim_kind = 'cash' then 'নগদ পুরষ্কার' else 'মাসিক বেতন' end),
      'subtitle', 'টিম পুরস্কার অনুমোদিত',
      'amount', v_req.amount,
      'createdAt', to_jsonb(v_now)#>>'{}'
    );
    update public.user_portfolios
    set balance = balance + v_req.amount,
        total_earned = total_earned + v_req.amount,
        bills = jsonb_build_array(v_bill) || bills,
        updated_at = v_now
    where user_id = v_req.user_id;
  else
    update public.user_extras
    set team_claims = coalesce(team_claims, '{}'::jsonb) - (v_req.vip_index::text || '-' || v_req.claim_kind),
        updated_at = v_now
    where user_id = v_req.user_id;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.admin_decide_reward_claim(uuid, text) to authenticated;
