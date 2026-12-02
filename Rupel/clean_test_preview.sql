-- READ-ONLY preview before cleaning test data. Changes nothing.
-- Run it, look at who owns what, then decide which two e-mails to put into clean_test_data.sql.

-- 1) every account, with its content counts
select
  coalesce(p.username, '?')                                   as username,
  u.email                                                     as email,
  (select count(*) from public.posts x where x.user_id = u.id)    as posts,
  (select count(*) from public.comments c where c.user_id = u.id) as comments,
  exists (select 1 from public.admins a where a.user_id = u.id)   as is_admin
from auth.users u
left join public.profiles p on p.id = u.id
order by u.created_at;

-- 2) totals that the cleanup would remove
select
  (select count(*) from public.posts)    as all_posts,
  (select count(*) from public.comments) as all_comments;
