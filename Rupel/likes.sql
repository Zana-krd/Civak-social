-- Rupel: real per-user likes (post_likes) + one safe function (toggle_like)
-- What it does (one transaction, all or nothing):
--   1) post_likes: removes duplicate rows (if any), adds a unique rule (one like per user per post)
--   2) removes the policy that let users write post_likes directly; reading stays public
--      (so the likers list works). Likes are written only by the function below.
--   3) function public.toggle_like(post_id): signed-in users only; adds or removes YOUR like,
--      and moves posts.likes / posts.likes_count by exactly 1. Returns is_liked + like_count.
--   4) tightens the posts guard trigger: like counters can ONLY change through toggle_like
--      (nobody, not even the post owner, can set them by hand); other people still cannot edit your text.
-- Existing like counts are kept as they are (old likes have no names, only the number).
-- Run once in Supabase -> SQL Editor (click in the editor first so nothing is selected, then Run).
-- Undo: likes_undo.sql

begin;

-- 1) one like per user per post
delete from public.post_likes a
using public.post_likes b
where a.ctid < b.ctid and a.post_id = b.post_id and a.user_id = b.user_id;

create unique index if not exists post_likes_post_user_uq
  on public.post_likes (post_id, user_id);

-- 2) only the function writes likes
drop policy if exists "Users manage own likes" on public.post_likes;

-- 3) the function
create or replace function public.toggle_like(p_post_id bigint)
returns table (is_liked boolean, like_count integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  existed boolean;
  new_count integer;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if not exists (select 1 from public.posts where id = p_post_id) then
    raise exception 'Post not found';
  end if;

  delete from public.post_likes where post_id = p_post_id and user_id = uid;
  if found then
    existed := true;
  else
    existed := false;
    insert into public.post_likes (post_id, user_id) values (p_post_id, uid)
    on conflict do nothing;
  end if;

  perform set_config('rupel.likes_rpc', '1', true);
  update public.posts p
     set likes = greatest(0, coalesce(p.likes, 0) + case when existed then -1 else 1 end),
         likes_count = greatest(0, coalesce(p.likes_count, 0) + case when existed then -1 else 1 end)
   where p.id = p_post_id
   returning p.likes into new_count;
  perform set_config('rupel.likes_rpc', '', true);

  return query select (not existed), coalesce(new_count, 0);
end;
$$;

revoke all on function public.toggle_like(bigint) from public;
revoke all on function public.toggle_like(bigint) from anon;
grant execute on function public.toggle_like(bigint) to authenticated;

-- 4) guard trigger: like counters only through toggle_like; others cannot edit text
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
  -- like counters can only be changed by toggle_like
  if (new.likes is distinct from old.likes or new.likes_count is distinct from old.likes_count)
     and coalesce(current_setting('rupel.likes_rpc', true), '') <> '1' then
    raise exception 'Likes can only be changed through toggle_like';
  end if;
  -- the owner may edit their own post
  if old.user_id is not null and old.user_id = auth.uid() then
    return new;
  end if;
  -- everybody else: only counters / timestamps may change (never text, author, image ...)
  if (to_jsonb(new) - 'likes' - 'likes_count' - 'comments_count' - 'reposts_count' - 'updated_at')
     is distinct from
     (to_jsonb(old) - 'likes' - 'likes_count' - 'comments_count' - 'reposts_count' - 'updated_at') then
    raise exception 'Only counters can be changed on other people''s posts';
  end if;
  return new;
end;
$$;

commit;

-- Check (read-only): post_likes should now only have the public read policy
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'post_likes'
order by cmd, policyname;
