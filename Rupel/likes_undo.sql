-- Undo of likes.sql: back to the previous guard (likes +-1 by anyone signed in) and direct post_likes writes.
begin;

drop function if exists public.toggle_like(bigint);
drop index if exists public.post_likes_post_user_uq;

create policy "Users manage own likes"
  on public.post_likes for all to public
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.posts_guard_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if old.user_id is not null and old.user_id = auth.uid() then
    return new;
  end if;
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

commit;
