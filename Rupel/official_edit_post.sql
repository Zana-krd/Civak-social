-- Edit the text of a post written by an OFFICIAL account (admin only). Only the text changes: images, poll, place stay.
-- Needs the guard trigger to let this one function through (it blocks text edits on other people's posts).
-- Undo: drop function public.admin_edit_official_post(bigint, text);  then re-run the posts_guard_update block of likes.sql
begin;

create or replace function public.posts_guard_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if (new.likes is distinct from old.likes or new.likes_count is distinct from old.likes_count)
     and coalesce(current_setting('rupel.likes_rpc', true), '') <> '1' then
    raise exception 'Likes can only be changed through toggle_like';
  end if;
  if old.user_id is not null and old.user_id = auth.uid() then return new; end if;
  -- admin editing an official account's post through admin_edit_official_post
  if coalesce(current_setting('rupel.admin_edit', true), '') = '1' then return new; end if;
  if (to_jsonb(new) - 'likes' - 'likes_count' - 'comments_count' - 'reposts_count' - 'updated_at')
     is distinct from
     (to_jsonb(old) - 'likes' - 'likes_count' - 'comments_count' - 'reposts_count' - 'updated_at') then
    raise exception 'Only counters can be changed on other people''s posts';
  end if;
  return new;
end;
$$;

create or replace function public.admin_edit_official_post(p_post bigint, p_content text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if coalesce(trim(p_content), '') = '' then raise exception 'empty'; end if;
  if not exists (
    select 1 from public.posts po join public.profiles pr on pr.id::text = po.user_id::text
    where po.id = p_post and coalesce(pr.official, false)
  ) then raise exception 'not_official_post'; end if;
  perform set_config('rupel.admin_edit', '1', true);
  update public.posts set content_ku = left(trim(p_content), 2000) where id = p_post;
  perform set_config('rupel.admin_edit', '', true);
end $$;
revoke all on function public.admin_edit_official_post(bigint, text) from public;
grant execute on function public.admin_edit_official_post(bigint, text) to authenticated;

commit;
