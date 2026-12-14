-- Run once in Supabase (SQL editor). Stores crashes reported by the error page. No personal data.
create table if not exists public.client_errors (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  code text,
  message text,
  path text,
  lang text,
  ua text,
  offline boolean default false
);
alter table public.client_errors enable row level security;
-- no policies: only the server (service role) writes; admins read through the dashboard SQL editor.
create index if not exists client_errors_created_idx on public.client_errors (created_at desc);
-- see the latest ones:  select created_at, code, message, path, ua from public.client_errors order by created_at desc limit 50;
-- clean up old rows:     delete from public.client_errors where created_at < now() - interval '30 days';
