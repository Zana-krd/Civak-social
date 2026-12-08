-- Writing streak: number of consecutive days (Kurdistan time) with at least one post, counted back from today
-- (a streak that ended yesterday still counts, so people have the whole day to continue it).
-- Read-only, returns one number. Run once in Supabase -> SQL Editor. Undo: writing_streak_undo.sql
begin;

create or replace function public.user_streak(p_user uuid)
returns int language sql stable security definer set search_path = public as $$
  with d as (
    select distinct (created_at at time zone 'Asia/Baghdad')::date as day
    from public.posts
    where user_id = p_user and created_at > now() - interval '400 days'
  ),
  base as (
    select case
      when exists (select 1 from d where day = (now() at time zone 'Asia/Baghdad')::date) then (now() at time zone 'Asia/Baghdad')::date
      else (now() at time zone 'Asia/Baghdad')::date - 1
    end as b
  ),
  r as (select day, row_number() over (order by day desc) rn from d)
  select count(*)::int from r, base where r.day = base.b - (r.rn - 1)::int
$$;
revoke all on function public.user_streak(uuid) from public;
grant execute on function public.user_streak(uuid) to anon, authenticated;

commit;
