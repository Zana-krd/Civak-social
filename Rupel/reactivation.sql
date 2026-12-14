-- "We miss you" e-mail: ONE mail per member, only for confirmed members who have been quiet for 10-60 days.
-- Run once in the Supabase SQL Editor. Undo: reactivation_undo.sql
alter table public.user_consents add column if not exists reactivation_sent_at timestamptz;
alter table public.user_consents add column if not exists reactivation_optout boolean not null default false;

create or replace function public.reactivation_due(p_min_days int default 10, p_max_days int default 60)
returns table (user_id uuid, email text, last_active timestamptz)
language sql stable security definer set search_path = public as $$
  select x.id, x.email, x.la from (
    select u.id, u.email::text as email,
      greatest(u.created_at, u.last_sign_in_at,
        (select max(c.last_seen_at) from public.user_clients c where c.user_id = u.id),
        (select max(p.created_at) from public.posts p where p.user_id = u.id),
        (select max(m.created_at) from public.comments m where m.user_id = u.id)) as la
    from auth.users u
  ) x
  join public.user_consents k on k.user_id = x.id
  where x.email is not null
    and public.is_email_verified(x.id)
    and k.reactivation_sent_at is null and not k.reactivation_optout
    and x.la < now() - make_interval(days => p_min_days)
    and x.la > now() - make_interval(days => p_max_days)
    and not exists (select 1 from public.admins a where a.user_id = x.id)
    and not exists (select 1 from public.bots b where b.account_id = x.id)
    and not exists (select 1 from public.profiles pr where pr.id = x.id and coalesce(pr.hidden, false))
    and not exists (select 1 from public.account_state s where s.user_id = x.id and (s.delete_after is not null or (s.deactivated_until is not null and s.deactivated_until > now())));
$$;
revoke all on function public.reactivation_due(int, int) from public, anon, authenticated;
grant execute on function public.reactivation_due(int, int) to service_role;
