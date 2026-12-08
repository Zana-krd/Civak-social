-- Rûpel daily push reminder: remembers which day was already sent, so a double cron call never sends twice.
-- Run once in Supabase -> SQL Editor. Undo: push_daily_undo.sql
begin;
create table if not exists public.push_daily_log (
  day date primary key,
  sent int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.push_daily_log enable row level security;
revoke all on public.push_daily_log from anon, authenticated;
commit;
