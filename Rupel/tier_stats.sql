-- Rupel: exact counts for user tiers (read-only function).
-- Run in Supabase SQL Editor (click inside the editor first so nothing is selected, then Run).
create or replace function public.profile_stats()
returns table (user_id text, posts_total integer, posts_30d integer, followers integer)
language sql
stable
security invoker
set search_path = public
as $$
  select u.uid,
         coalesce(p.total, 0)::integer,
         coalesce(p.recent, 0)::integer,
         coalesce(f.cnt, 0)::integer
  from (
    select user_id::text as uid from public.posts where user_id is not null
    union
    select following_id::text from public.follows where following_id is not null
  ) u
  left join (
    select user_id::text as uid,
           count(*) as total,
           count(*) filter (where created_at >= now() - interval '30 days') as recent
    from public.posts where user_id is not null group by 1
  ) p on p.uid = u.uid
  left join (
    select following_id::text as uid, count(*) as cnt
    from public.follows where following_id is not null group by 1
  ) f on f.uid = u.uid;
$$;
grant execute on function public.profile_stats() to anon, authenticated;
