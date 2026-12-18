-- Run once in the Supabase SQL Editor.
alter table public.auth_accounts add column if not exists email_verified_at timestamptz;
