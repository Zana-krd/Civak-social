-- Rûpel bots (phase 1): declared bot accounts that post ready-made content from a content bank.
-- Only the server (service role) reads/writes bots and bot_content: RLS on, no public policies.
-- The app only learns WHICH accounts are bots through bot_accounts() (usernames), to show the 🤖 label.
-- Run once in Supabase -> SQL Editor. Undo: bots_undo.sql
begin;

create table if not exists public.bots (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null unique,                 -- the profile that posts (create the account first)
  kind text not null,                              -- poetry | proverb | question | other (matches bot_content.kind)
  lang text not null check (lang in ('ku','so')),  -- ku = Kurmancî, so = Soranî
  daily_max int not null default 2 check (daily_max between 1 and 3),
  active boolean not null default true,
  last_post_at timestamptz,
  last_status text,
  created_at timestamptz not null default now()
);

create table if not exists public.bot_content (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  lang text not null check (lang in ('ku','so')),
  body text not null check (length(body) between 5 and 2000),
  active boolean not null default true,            -- set false to retire an item
  used_at timestamptz,                             -- when it was posted (null = not yet)
  created_at timestamptz not null default now()
);
create index if not exists bot_content_pick_idx on public.bot_content (kind, lang, used_at);

alter table public.bots enable row level security;
alter table public.bot_content enable row level security;
revoke all on public.bots from anon, authenticated;
revoke all on public.bot_content from anon, authenticated;

create or replace function public.bot_accounts()
returns table (username text)
language sql stable security definer set search_path = public as $$
  select p.username::text from public.bots b join public.profiles p on p.id::text = b.account_id::text where b.active;
$$;
revoke all on function public.bot_accounts() from public;
grant execute on function public.bot_accounts() to anon, authenticated;

commit;

-- Example (after creating the account, e.g. @helbesta_roje):
--   insert into public.bots (account_id, kind, lang, daily_max)
--     select id, 'poetry', 'ku', 2 from public.profiles where username = 'helbesta_roje';
--   insert into public.bot_content (kind, lang, body) values ('poetry','ku','... text reviewed by a native speaker ...');
