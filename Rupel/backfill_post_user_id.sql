-- Rupel: give old posts that have no user_id to their real owner (matched by @handle, only when exactly one profile matches).
-- Needed so that menu / mute / block / edit work on those old posts. Safe: only touches rows where user_id IS NULL.
-- Run in Supabase SQL Editor (click inside the editor first so nothing is selected, then Run).
update public.posts p
set user_id = m.id
from (
  select lower(replace(username, '@', '')) as h, (array_agg(id))[1] as id
  from public.profiles
  where username is not null
  group by 1
  having count(*) = 1
) m
where p.user_id is null
  and p.author_handle is not null
  and lower(replace(p.author_handle, '@', '')) = m.h;

-- result: how many posts still have no owner (they cannot be matched to any profile)
select count(*) as posts_still_without_user_id from public.posts where user_id is null;
