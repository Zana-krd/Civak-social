-- Automatic news: sources (a site/feed address + the official account that posts from it).
-- Only the server (service role) reads and writes this table: RLS is on and there are no public policies.
-- Run once. Undo: news_sources_undo.sql
begin;
create table if not exists public.news_sources (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  label text,
  account_id uuid not null,
  active boolean not null default true,
  max_per_run int not null default 5 check (max_per_run between 1 and 10),
  last_run timestamptz,
  last_status text,
  created_at timestamptz not null default now()
);
alter table public.news_sources enable row level security;
revoke all on public.news_sources from anon, authenticated;
commit;
