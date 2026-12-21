-- Run this in the Supabase SQL editor for the Slipway project.
-- The Next.js server uses the service role key. Do not expose that key to the browser.

create table if not exists public.slipway_store (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.slipway_store enable row level security;

revoke all on table public.slipway_store from anon, authenticated;
