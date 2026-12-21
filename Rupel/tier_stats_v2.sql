-- Rûpel: level counts v2. Adds two numbers per member to profile_stats():
--   orig_posts   = own posts that are NOT reposts (reposts are stored as posts with a 🔁 line)
--   interactions = likes given + comments written + reposts made
-- The old columns stay the same, so the app keeps working before and after this runs.
-- Run in Supabase SQL Editor (click inside the editor first so nothing is selected, then Run).
-- Undo: run tier_stats.sql again (it recreates the previous version).
begin;

drop function if exists public.profile_stats();

create or replace function public.profile_stats()
returns table (user_id text, posts_total integer, posts_30d integer, followers integer, orig_posts integer, interactions integer)
language sql
stable
security definer
set search_path = public
as $$
  with pp as (
    select user_id::text as uid,
           (coalesce(content_ku::text, '') ~ '(^|\n)[[:space:]]*🔁') as is_repost,
           created_at
    from public.posts where user_id is not null
  ),
  pc as (
    select uid,
           count(*) as total,
           count(*) filter (where created_at >= now() - interval '30 days') as recent,
           count(*) filter (where not is_repost) as orig,
           count(*) filter (where is_repost) as reposts
    from pp group by uid
  ),
  fl as (select following_id::text as uid, count(*) as cnt from public.follows where following_id is not null group by 1),
  lk as (select user_id::text as uid, count(*) as cnt from public.post_likes where user_id is not null group by 1),
  cm as (select user_id::text as uid, count(*) as cnt from public.comments where user_id is not null group by 1),
  u as (
    select uid from pc union select uid from fl union select uid from lk union select uid from cm
  )
  select u.uid,
         coalesce(pc.total, 0)::integer,
         coalesce(pc.recent, 0)::integer,
         coalesce(fl.cnt, 0)::integer,
         coalesce(pc.orig, 0)::integer,
         (coalesce(lk.cnt, 0) + coalesce(cm.cnt, 0) + coalesce(pc.reposts, 0))::integer
  from u
  left join pc on pc.uid = u.uid
  left join fl on fl.uid = u.uid
  left join lk on lk.uid = u.uid
  left join cm on cm.uid = u.uid;
$$;

grant execute on function public.profile_stats() to anon, authenticated;

commit;
