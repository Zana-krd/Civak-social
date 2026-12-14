-- Ranking helper for follow suggestions. Returns ONLY (user_id, score): no dates, no push status.
-- Run once in the Supabase SQL Editor. Undo: suggest_rank_undo.sql
create or replace function public.suggestion_scores()
returns table(user_id uuid, score numeric)
language sql stable security definer set search_path = public as $$
  select p.id,
    (least(coalesce(a.n, 0), 5)
     + case when a.last_at > now() - interval '3 days' then 2 else 0 end
     + case when exists (select 1 from public.push_subscriptions s where s.user_id = p.id) then 3 else 0 end
     + case when coalesce(p.official, false) or exists (select 1 from public.bots b where b.account_id = p.id and b.active) then 5 else 0 end
    )::numeric
  from public.profiles p
  left join lateral (
    select count(*) n, max(created_at) last_at from public.posts x
    where x.user_id = p.id and x.created_at > now() - interval '14 days'
  ) a on true
  where coalesce(p.hidden, false) = false
    and not public.is_deactivated(p.id);
$$;
grant execute on function public.suggestion_scores() to authenticated;
