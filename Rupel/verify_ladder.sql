-- Rûpel: automatic warning ladder for members who never confirm their E-Mail.
--   5 days left -> warning 1, 3 days left -> warning 2, 1 day left -> FINAL warning, then the account is deleted
--   (never earlier than 24 hours after the final warning). Accounts with a post/comment, admins and bots are never touched.
-- Safe to run more than once. Run it in the Supabase SQL Editor.
-- Undo: see the end of this file.
begin;

alter table public.user_consents add column if not exists verify_stage smallint not null default 0;
alter table public.user_consents add column if not exists verify_final_at timestamptz;

-- members who already got the old single reminder count as having had warning 2
update public.user_consents set verify_stage = 2
where email_verified_at is null and verify_reminded_at is not null and verify_stage = 0;

-- who must get which warning now (only the highest stage that is due, once per stage)
create or replace function public.verify_ladder_due()
returns table (user_id uuid, email text, stage int, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select * from (
    select u.id as user_id, u.email::text as email,
           case when u.created_at <= now() - interval '6 days' then 3
                when u.created_at <= now() - interval '4 days' then 2
                when u.created_at <= now() - interval '2 days' then 1
                else 0 end as stage,
           u.created_at
    from auth.users u
    join public.user_consents c on c.user_id = u.id
    where c.email_verified_at is null and u.email is not null
      and not public.is_email_verified(u.id)
      and not exists (select 1 from public.admins a where a.user_id = u.id)
      and not exists (select 1 from public.bots b where b.account_id = u.id)
      and not exists (select 1 from public.posts p where p.user_id = u.id)
      and not exists (select 1 from public.comments cm where cm.user_id = u.id)
      and c.verify_stage < (case when u.created_at <= now() - interval '6 days' then 3
                                 when u.created_at <= now() - interval '4 days' then 2
                                 when u.created_at <= now() - interval '2 days' then 1 else 0 end)
  ) t where t.stage > 0;
$$;
revoke all on function public.verify_ladder_due() from public, anon, authenticated;
grant execute on function public.verify_ladder_due() to service_role;

-- accounts that may be deleted: 7+ days old, unverified, no activity, AND the final warning went out 24+ hours ago
create or replace function public.unverified_expired()
returns table (user_id uuid, email text, created_at timestamptz) language sql stable security definer set search_path = public as $$
  select u.id, u.email::text, u.created_at from auth.users u
  join public.user_consents c on c.user_id = u.id
  where u.created_at < now() - interval '7 days'
    and c.verify_final_at is not null and c.verify_final_at < now() - interval '24 hours'
    and not public.is_email_verified(u.id)
    and not exists (select 1 from public.admins a where a.user_id = u.id)
    and not exists (select 1 from public.bots b where b.account_id = u.id)
    and not exists (select 1 from public.posts p where p.user_id = u.id)
    and not exists (select 1 from public.comments cm where cm.user_id = u.id);
$$;
revoke all on function public.unverified_expired() from public, anon, authenticated;
grant execute on function public.unverified_expired() to service_role;

commit;

-- UNDO (run only if needed): restores the old rule (7 days, no final-warning condition)
-- create or replace function public.unverified_expired() returns table (user_id uuid, email text, created_at timestamptz) language sql stable security definer set search_path = public as $$
--   select u.id, u.email::text, u.created_at from auth.users u where u.created_at < now() - interval '7 days' and not public.is_email_verified(u.id)
--   and not exists (select 1 from public.admins a where a.user_id = u.id) and not exists (select 1 from public.bots b where b.account_id = u.id)
--   and not exists (select 1 from public.posts p where p.user_id = u.id) and not exists (select 1 from public.comments c where c.user_id = u.id); $$;
-- drop function if exists public.verify_ladder_due();
