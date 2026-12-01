-- Rupel: close the open write holes on posts and comments (RLS)
-- Found in the audit:
--   posts    "Allow public insert" (true)  -> anyone, even NOT signed in, can create posts in any name
--   posts    "Allow public update" (true)  -> anyone can rewrite ANY post's text or likes
--   comments "Allow authenticated insert comments" (true) -> a signed-in user can comment in someone else's name
-- What this script does (one transaction, all or nothing):
--   1) posts: only signed-in users can insert, and only with user_id = themselves
--   2) posts: only signed-in users can update. A guard trigger then decides:
--        - the post's owner may change the post (edit text)
--        - anyone else may change ONLY the like counters, and by at most 1 per update
--          (so the current like button keeps working; a proper per-user likes table comes later)
--   3) comments: removes the open insert policy (the correct one "Authenticated users can comment" stays)
-- Delete rules are not touched (owner only).
-- Run once in Supabase -> SQL Editor (click in the editor first so nothing is selected, then Run).
-- Undo: posts_comments_security_undo.sql
-- Note: very old posts that have no user_id can no longer be edited by anyone (likes still work).

begin;

-- 1) posts insert
drop policy if exists "Allow public insert" on public.posts;
create policy "posts_insert_own"
  on public.posts for insert to authenticated
  with check (auth.uid() = user_id);

-- 2) posts update + guard trigger
drop policy if exists "Allow public update" on public.posts;
create policy "posts_update_guarded"
  on public.posts for update to authenticated
  using (true) with check (true);

create or replace function public.posts_guard_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- no signed-in user (SQL editor / service role): do not interfere
  if auth.uid() is null then
    return new;
  end if;
  -- the owner may edit their own post
  if old.user_id is not null and old.user_id = auth.uid() then
    return new;
  end if;
  -- everybody else: only the like counters may change, and by at most 1
  if (to_jsonb(new) - 'likes' - 'likes_count') is distinct from (to_jsonb(old) - 'likes' - 'likes_count') then
    raise exception 'Only likes can be changed on other people''s posts';
  end if;
  if abs(coalesce(new.likes, 0) - coalesce(old.likes, 0)) > 1
     or abs(coalesce(new.likes_count, 0) - coalesce(old.likes_count, 0)) > 1 then
    raise exception 'Invalid likes change';
  end if;
  return new;
end;
$$;

drop trigger if exists posts_guard_update_trg on public.posts;
create trigger posts_guard_update_trg
  before update on public.posts
  for each row execute function public.posts_guard_update();

-- 3) comments
drop policy if exists "Allow authenticated insert comments" on public.comments;

commit;

-- Check (read-only)
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename in ('posts', 'comments')
order by tablename, cmd, policyname;
