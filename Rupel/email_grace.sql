-- Rûpel: e-mail confirmation with a 3-day grace period.
-- Run once in Supabase -> SQL Editor, THEN switch off Authentication -> Sign In / Providers -> Email -> "Confirm email".
-- Safe to run twice.
begin;

alter table public.user_consents add column if not exists email_verified_at timestamptz;
alter table public.user_consents add column if not exists verify_reminded_at timestamptz;

-- everyone who already has an account: confirmed under the old rule -> counts as verified
insert into public.user_consents (user_id, email_verified_at)
select u.id, u.email_confirmed_at from auth.users u
on conflict (user_id) do nothing;
update public.user_consents c set email_verified_at = u.email_confirmed_at
from auth.users u where u.id = c.user_id and c.email_verified_at is null and u.email_confirmed_at is not null;

-- one open code/link per member (only the server touches this table)
create table if not exists public.email_verifications (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null,
  token text not null unique,
  attempts int not null default 0,
  last_sent_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table public.email_verifications enable row level security;
revoke all on public.email_verifications from anon, authenticated;

-- the app asks: am I verified, and until when may I post without it?
create or replace function public.my_email_status()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'verified', coalesce((select c.email_verified_at is not null from public.user_consents c where c.user_id = auth.uid()), true),
    'deadline', (select u.created_at + interval '3 days' from auth.users u where u.id = auth.uid())
  );
$$;
revoke all on function public.my_email_status() from public;
grant execute on function public.my_email_status() to authenticated;

-- daily reminder job: members still unverified after 2 days, not reminded yet
create or replace function public.email_verify_due()
returns table (user_id uuid, email text) language sql stable security definer set search_path = public as $$
  select u.id, u.email::text from auth.users u
  join public.user_consents c on c.user_id = u.id
  where c.email_verified_at is null and c.verify_reminded_at is null
    and u.email is not null and u.created_at < now() - interval '2 days';
$$;
revoke all on function public.email_verify_due() from public, anon, authenticated;
grant execute on function public.email_verify_due() to service_role;

commit;
