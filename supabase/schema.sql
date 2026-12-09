-- PrintHub Solutions: Supabase (Postgres) schema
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
