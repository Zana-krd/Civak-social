-- Rûpel: members who asked to delete their own account must not receive the "confirm your E-Mail or we delete you" warnings,
-- and the unconfirmed-account purge must leave them to their own deletion date. Needs verify_ladder.sql first.
-- Safe to run more than once. Undo: run verify_ladder.sql again (it recreates the previous versions).
begin;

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
      and not exists (select 1 from public.account_state st where st.user_id = u.id and st.delete_after is not null)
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
    and not exists (select 1 from public.account_state st where st.user_id = u.id and st.delete_after is not null)
    and not exists (select 1 from public.admins a where a.user_id = u.id)
    and not exists (select 1 from public.bots b where b.account_id = u.id)
    and not exists (select 1 from public.posts p where p.user_id = u.id)
    and not exists (select 1 from public.comments cm where cm.user_id = u.id);
$$;
revoke all on function public.unverified_expired() from public, anon, authenticated;
grant execute on function public.unverified_expired() to service_role;

commit;
