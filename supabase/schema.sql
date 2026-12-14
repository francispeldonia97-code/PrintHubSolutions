-- Campus Print: Supabase (Postgres) schema
-- Run this once in Supabase Dashboard -> SQL Editor -> New query -> Run.
--
-- The Express server talks to Supabase with the SERVICE ROLE key, which bypasses
-- Row Level Security. RLS is enabled on every table with NO policies, so the
-- public anon key (and anyone using it from a browser) cannot read or write anything.

create table if not exists public.users (
  uid              text primary key,
  display_name     text not null,
  email            text not null,
  phone            text not null default '',
  address          text not null default '',
  preferred_branch text not null default 'Main Branch',
  role             text not null default 'customer' check (role in ('customer','staff','admin')),
  account_type     text not null default 'Student',
  branch           text not null default 'Main Branch',
  status           text not null default 'Active' check (status in ('Active','Suspended')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists users_email_idx on public.users (lower(email));

create table if not exists public.auth_accounts (
  uid            text primary key,
  email          text not null unique,
  password_hash  text not null,
  created_at     timestamptz not null default now()
);

create table if not exists public.orders (
  order_id          text primary key,
  owner_id          text not null,
  customer_name     text not null,
  shop              text not null,
  summary           text not null default '',
  fulfillment       text not null,
  fulfillment_label text not null default '',
  delivery_address  text not null default '',
  payment_method    text not null,
  payment_ref       text not null default '',
  item_count        integer not null default 0,
  subtotal          numeric(12,2) not null default 0,
  delivery_fee      numeric(12,2) not null default 0,
  total             numeric(12,2) not null default 0,
  status            text not null,
  date_label        text not null default '',
  step1_desc        text not null default '',
  step1_time        text not null default '',
  step2_desc        text not null default '',
  step2_time        text not null default '',
  step3_desc        text not null default '',
  step3_time        text not null default '',
  step4_desc        text not null default '',
  step4_time        text not null default '',
  step3_done        boolean not null default false,
  step4_done        boolean not null default false,
  items             jsonb not null default '[]'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists orders_owner_idx   on public.orders (owner_id, created_at desc);
create index if not exists orders_created_idx on public.orders (created_at desc);

create table if not exists public.quotes (
  quote_id           text primary key,
  owner_id           text not null,
  customer_name      text not null,
  product_type       text not null check (product_type in ('tarpaulin','sticker')),
  artwork_mode       text not null check (artwork_mode in ('upload','layout')),
  artwork_name       text not null default '',
  artwork_public_id  text not null default '',
  layout_notes       text not null default '',
  width              numeric(10,2) not null,
  height             numeric(10,2) not null,
  unit               text not null check (unit in ('ft','in')),
  quantity           integer not null,
  estimated_total    numeric(12,2) not null,
  status             text not null default 'Pending Review',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists quotes_owner_idx on public.quotes (owner_id);

create table if not exists public.bulk_inquiries (
  inquiry_id  text primary key,
  owner_id    text not null,
  contact     text not null,
  status      text not null default 'New',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.inventory (
  item_id        text primary key,
  name           text not null,
  shop           text not null,
  branch         text not null,
  stock_qty      numeric not null default 0,
  unit           text not null default '',
  min_threshold  numeric not null default 0,
  po_status      text not null default 'None' check (po_status in ('None','PO Drafted','PO Approved'))
);

create table if not exists public.team_members (
  member_id   text primary key,
  name        text not null,
  email       text not null,
  role_label  text not null,
  role_type   text not null check (role_type in ('Staff','Customer')),
  branch      text not null,
  status      text not null default 'Active' check (status in ('Active','Suspended'))
);

-- Metadata for uploaded print files. The bytes live in Supabase Storage.
create table if not exists public.print_files (
  id            uuid primary key default gen_random_uuid(),
  owner_uid     text not null,
  filename      text not null,
  content_type  text not null,
  size_bytes    integer not null,
  storage_path  text not null unique,
  created_at    timestamptz not null default now()
);
create index if not exists print_files_owner_idx on public.print_files (owner_uid);

-- ---------------------------------------------------------------------------
-- Integrity fixes (idempotent: safe to re-run on an existing database)
-- ---------------------------------------------------------------------------

-- 1. Emails are always stored lowercase, and a login email can only exist once.
create or replace function public.lowercase_email() returns trigger
language plpgsql as $$
begin
  new.email := lower(trim(new.email));
  return new;
end;
$$;

drop trigger if exists users_lowercase_email on public.users;
create trigger users_lowercase_email before insert or update on public.users
  for each row execute function public.lowercase_email();

drop trigger if exists auth_accounts_lowercase_email on public.auth_accounts;
create trigger auth_accounts_lowercase_email before insert or update on public.auth_accounts
  for each row execute function public.lowercase_email();

drop trigger if exists team_members_lowercase_email on public.team_members;
create trigger team_members_lowercase_email before insert or update on public.team_members
  for each row execute function public.lowercase_email();

-- Replaces the old non-unique users_email_idx. If this fails, two users share an
-- email (ignoring case): resolve the duplicate rows, then run it again.
drop index if exists public.users_email_idx;
create unique index if not exists users_email_unique_idx on public.users (lower(email));

-- 2. Foreign keys (NOT VALID = enforced for new rows without failing on old data;
--    run "alter table ... validate constraint ..." once any old orphans are cleaned up).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'users_uid_fkey') then
    alter table public.users add constraint users_uid_fkey
      foreign key (uid) references public.auth_accounts (uid) on delete cascade not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_owner_fkey') then
    alter table public.orders add constraint orders_owner_fkey
      foreign key (owner_id) references public.users (uid) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'quotes_owner_fkey') then
    alter table public.quotes add constraint quotes_owner_fkey
      foreign key (owner_id) references public.users (uid) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'bulk_inquiries_owner_fkey') then
    alter table public.bulk_inquiries add constraint bulk_inquiries_owner_fkey
      foreign key (owner_id) references public.users (uid) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'print_files_owner_fkey') then
    alter table public.print_files add constraint print_files_owner_fkey
      foreign key (owner_uid) references public.users (uid) not valid;
  end if;
end $$;

create index if not exists quotes_created_idx on public.quotes (created_at desc);
create index if not exists bulk_inquiries_created_idx on public.bulk_inquiries (created_at desc);

-- 3. updated_at is maintained by the database, not just by application code.
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists users_touch_updated_at on public.users;
create trigger users_touch_updated_at before update on public.users
  for each row execute function public.touch_updated_at();
drop trigger if exists orders_touch_updated_at on public.orders;
create trigger orders_touch_updated_at before update on public.orders
  for each row execute function public.touch_updated_at();
drop trigger if exists quotes_touch_updated_at on public.quotes;
create trigger quotes_touch_updated_at before update on public.quotes
  for each row execute function public.touch_updated_at();
drop trigger if exists bulk_inquiries_touch_updated_at on public.bulk_inquiries;
create trigger bulk_inquiries_touch_updated_at before update on public.bulk_inquiries
  for each row execute function public.touch_updated_at();

-- 4. Atomic multi-table writes. Each function runs in a single transaction, so a
--    failure rolls back both tables. A duplicate email raises SQLSTATE 23505.
create or replace function public.create_account(
  p_uid text,
  p_email text,
  p_password_hash text,
  p_display_name text,
  p_phone text,
  p_account_type text
) returns public.users
language plpgsql security definer set search_path = public as $$
declare
  result public.users;
begin
  insert into public.auth_accounts (uid, email, password_hash)
  values (p_uid, p_email, p_password_hash);

  insert into public.users (uid, display_name, email, phone, account_type, role, status)
  values (p_uid, p_display_name, p_email, p_phone, p_account_type, 'customer', 'Active')
  returning * into result;

  return result;
end;
$$;

create or replace function public.update_user_profile(
  p_uid text,
  p_display_name text,
  p_email text,
  p_phone text,
  p_address text,
  p_preferred_branch text
) returns public.users
language plpgsql security definer set search_path = public as $$
declare
  result public.users;
begin
  update public.auth_accounts set email = p_email where uid = p_uid;

  update public.users
     set display_name = p_display_name,
         email = p_email,
         phone = p_phone,
         address = p_address,
         preferred_branch = p_preferred_branch,
         branch = p_preferred_branch
   where uid = p_uid
   returning * into result;

  return result;
end;
$$;

-- Creates an admin login + profile + team-directory row in one transaction.
-- p_first_only = true is used by the one-time setup: it fails (SQLSTATE PH001) if
-- any admin already exists. The advisory lock stops two simultaneous setups from
-- both succeeding.
create or replace function public.create_admin_account(
  p_uid text,
  p_email text,
  p_password_hash text,
  p_display_name text,
  p_phone text,
  p_first_only boolean
) returns public.users
language plpgsql security definer set search_path = public as $$
declare
  result public.users;
  is_first boolean;
begin
  perform pg_advisory_xact_lock(884201);

  is_first := not exists (select 1 from public.users where role = 'admin');
  if p_first_only and not is_first then
    raise exception 'An administrator already exists.' using errcode = 'PH001';
  end if;

  insert into public.auth_accounts (uid, email, password_hash)
  values (p_uid, p_email, p_password_hash);

  insert into public.users (uid, display_name, email, phone, account_type, role, status, branch, preferred_branch)
  values (p_uid, p_display_name, p_email, p_phone, 'Super Admin', 'admin', 'Active', 'All Branches', 'All Branches')
  returning * into result;

  insert into public.team_members (member_id, name, email, role_label, role_type, branch, status)
  values ('mem-' || p_uid, p_display_name, result.email,
          case when is_first then 'Super Admin' else 'Admin' end,
          'Staff', 'All Branches', 'Active');

  return result;
end;
$$;

-- Creates a staff login + profile + team-directory row in one transaction.
create or replace function public.create_staff_account(
  p_uid text,
  p_email text,
  p_password_hash text,
  p_display_name text,
  p_branch text
) returns public.users
language plpgsql security definer set search_path = public as $$
declare
  result public.users;
begin
  insert into public.auth_accounts (uid, email, password_hash)
  values (p_uid, p_email, p_password_hash);

  insert into public.users (uid, display_name, email, account_type, role, status, branch, preferred_branch)
  values (p_uid, p_display_name, p_email, 'Staff', 'staff', 'Active', p_branch, p_branch)
  returning * into result;

  insert into public.team_members (member_id, name, email, role_label, role_type, branch, status)
  values ('mem-' || p_uid, p_display_name, result.email, 'Staff · Associate', 'Staff', p_branch, 'Active');

  return result;
end;
$$;

-- Gives an existing team-list entry (made by the old "Add staff" form, which created no login)
-- a real staff login. If that email already has an account, that account is made staff instead
-- (an admin is never downgraded). Error codes: PH002 not found, PH003 not staff, PH004 password needed.
create or replace function public.create_login_for_member(
  p_uid text,
  p_member_id text,
  p_password_hash text default null
) returns public.users
language plpgsql security definer set search_path = public as $$
declare
  m public.team_members;
  existing public.users;
  result public.users;
begin
  select * into m from public.team_members where member_id = p_member_id;
  if not found then
    raise exception 'Team member not found.' using errcode = 'PH002';
  end if;
  if m.role_type <> 'Staff' then
    raise exception 'Only staff members can have a login.' using errcode = 'PH003';
  end if;

  select * into existing from public.users where lower(email) = lower(m.email);
  if found then
    if existing.role = 'admin' then
      return existing;
    end if;
    update public.users
       set role = 'staff', account_type = 'Staff', status = m.status,
           branch = m.branch, preferred_branch = m.branch
     where uid = existing.uid
     returning * into result;
    return result;
  end if;

  if p_password_hash is null or p_password_hash = '' then
    raise exception 'A temporary password is required to create this login.' using errcode = 'PH004';
  end if;

  insert into public.auth_accounts (uid, email, password_hash)
  values (p_uid, m.email, p_password_hash);

  insert into public.users (uid, display_name, email, account_type, role, status, branch, preferred_branch)
  values (p_uid, m.name, m.email, 'Staff', 'staff', m.status, m.branch, m.branch)
  returning * into result;

  return result;
end;
$$;

-- Only the server (service role) may call these.
revoke all on function public.create_account(text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.update_user_profile(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_account(text, text, text, text, text, text) to service_role;
grant execute on function public.update_user_profile(text, text, text, text, text, text) to service_role;
revoke all on function public.create_staff_account(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_staff_account(text, text, text, text, text) to service_role;
revoke all on function public.create_login_for_member(text, text, text) from public, anon, authenticated;
grant execute on function public.create_login_for_member(text, text, text) to service_role;
revoke all on function public.create_admin_account(text, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.create_admin_account(text, text, text, text, text, boolean) to service_role;

-- ---------------------------------------------------------------------------
-- Read-only report functions for the shared-dashboard API (/api/reports/*).
-- They return totals only: no names, addresses, phone numbers or payment refs.
-- Only the server (service role) can call them; anon/public cannot.
-- Revenue counts Completed orders, matching the Super Admin dashboard.
-- ---------------------------------------------------------------------------
create or replace function public.report_summary(p_days int)
returns table (orders bigint, completed_orders bigint, revenue numeric, avg_order_value numeric, items_sold bigint)
language sql stable security definer set search_path = public as $$
  select count(*)::bigint,
         (count(*) filter (where status = 'Completed'))::bigint,
         coalesce(sum(total) filter (where status = 'Completed'), 0),
         coalesce(round(avg(total) filter (where status = 'Completed'), 2), 0),
         coalesce(sum(item_count) filter (where status = 'Completed'), 0)::bigint
  from public.orders
  where created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)));
$$;

create or replace function public.report_orders_by_status(p_days int)
returns table (status text, orders bigint)
language sql stable security definer set search_path = public as $$
  select o.status, count(*)::bigint
  from public.orders o
  where o.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)))
  group by o.status
  order by 2 desc;
$$;

create or replace function public.report_top_products(p_days int, p_limit int)
returns table (name text, quantity bigint, revenue numeric)
language sql stable security definer set search_path = public as $$
  select coalesce(item->>'title', 'Unknown'),
         coalesce(sum(coalesce((item->>'quantity')::int, 0)), 0)::bigint,
         coalesce(sum(coalesce((item->>'lineTotal')::numeric, 0)), 0)
  from public.orders o
  cross join lateral jsonb_array_elements(o.items) as item
  where o.status = 'Completed'
    and o.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)))
  group by 1
  order by 3 desc
  limit greatest(1, least(coalesce(p_limit, 10), 100));
$$;

create or replace function public.report_sales_by_day(p_days int)
returns table (day date, orders bigint, completed_orders bigint, revenue numeric)
language sql stable security definer set search_path = public as $$
  select (o.created_at at time zone 'Asia/Manila')::date,
         count(*)::bigint,
         (count(*) filter (where o.status = 'Completed'))::bigint,
         coalesce(sum(o.total) filter (where o.status = 'Completed'), 0)
  from public.orders o
  where o.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)))
  group by 1
  order by 1;
$$;

create or replace function public.report_sales_by_shop(p_days int)
returns table (shop text, orders bigint, completed_orders bigint, revenue numeric)
language sql stable security definer set search_path = public as $$
  select o.shop,
         count(*)::bigint,
         (count(*) filter (where o.status = 'Completed'))::bigint,
         coalesce(sum(o.total) filter (where o.status = 'Completed'), 0)
  from public.orders o
  where o.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)))
  group by o.shop
  order by 4 desc;
$$;

revoke all on function public.report_summary(int) from public, anon, authenticated;
revoke all on function public.report_orders_by_status(int) from public, anon, authenticated;
revoke all on function public.report_top_products(int, int) from public, anon, authenticated;
revoke all on function public.report_sales_by_day(int) from public, anon, authenticated;
revoke all on function public.report_sales_by_shop(int) from public, anon, authenticated;
grant execute on function public.report_summary(int) to service_role;
grant execute on function public.report_orders_by_status(int) to service_role;
grant execute on function public.report_top_products(int, int) to service_role;
grant execute on function public.report_sales_by_day(int) to service_role;
grant execute on function public.report_sales_by_shop(int) to service_role;

-- Lock everything down: RLS on, no policies => only the service role can access.
alter table public.users          enable row level security;
alter table public.auth_accounts  enable row level security;
alter table public.orders         enable row level security;
alter table public.quotes         enable row level security;
alter table public.bulk_inquiries enable row level security;
alter table public.inventory      enable row level security;
alter table public.team_members   enable row level security;
alter table public.print_files    enable row level security;

-- Private storage bucket for uploaded print files (4 MB limit per file).
insert into storage.buckets (id, name, public, file_size_limit)
values ('print-files', 'print-files', false, 4194304)
on conflict (id) do update set public = false, file_size_limit = 4194304;

-- Email verification (see add_email_verification.sql)
alter table public.auth_accounts add column if not exists email_verified_at timestamptz;

-- Password reset and verification requests waiting for the admin to send.
create table if not exists public.account_requests (
  email        text not null,
  purpose      text not null check (purpose in ('reset','verify')),
  requested_at timestamptz not null default now(),
  primary key (email, purpose)
);
alter table public.account_requests enable row level security;
