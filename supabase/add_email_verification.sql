-- Run once in the Supabase SQL Editor.
alter table public.auth_accounts add column if not exists email_verified_at timestamptz;

-- Password reset and verification requests waiting for the admin to send.
create table if not exists public.account_requests (
  email        text not null,
  purpose      text not null check (purpose in ('reset','verify')),
  requested_at timestamptz not null default now(),
  primary key (email, purpose)
);
alter table public.account_requests enable row level security;
