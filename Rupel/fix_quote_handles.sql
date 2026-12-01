-- OPTIONAL. Old quote-reposts were saved with author_handle WITHOUT "@" (all other posts have it).
-- New quote-reposts are already saved correctly by install_fix2.py. This fixes the old ones.

-- Step 1: look first (this only reads). Expect a few rows at most.
select id, author_handle, left(content_ku, 40) as content
from public.posts
where author_handle is not null and author_handle <> '' and author_handle not like '@%'
order by id;

-- Step 2: only if step 1 looks right, run this:
-- update public.posts
--   set author_handle = '@' || lower(author_handle)
-- where author_handle is not null and author_handle <> '' and author_handle not like '@%';
