-- Rupel: PREVIEW ONLY (changes nothing). Shows posts and comments whose author's login no longer exists.
-- Run it in the Supabase SQL Editor and look at the rows before running orphans_cleanup.sql.
select 'post' as kind, p.id::text as id, p.author_handle, left(p.content_ku::text, 60) as text, p.created_at
from public.posts p
where p.user_id is not null
  and not exists (select 1 from auth.users u where u.id::text = p.user_id::text)
union all
select 'comment', c.id::text, c.author_handle, left(c.content::text, 60), null
from public.comments c
where c.user_id is not null
  and not exists (select 1 from auth.users u where u.id::text = c.user_id::text)
order by 1, 5 desc nulls last;

-- Posts with NO user id at all (old test data): listed separately, never touched by the cleanup.
select 'no-user-id' as kind, p.id::text, p.author_handle, left(p.content_ku::text, 60), p.created_at
from public.posts p where p.user_id is null order by p.created_at desc;
