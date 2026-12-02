-- Rich posting from official accounts (images, place, poll, thread/Rêz; quotes are plain text inside the post, as in the app)
-- and profile editing for official accounts (name, bio, place, avatar, cover).
-- Run once (after verified_official.sql). Undo: official_composer_undo.sql
begin;

drop function if exists public.admin_post_as(uuid, text);
drop function if exists public.admin_post_as(uuid, text, text[], text, jsonb, uuid, int);
create or replace function public.admin_post_as(
  p_user uuid, p_content text,
  p_images text[] default null, p_place text default null, p_poll jsonb default null,
  p_thread uuid default null, p_pos int default null
) returns text language plpgsql security definer set search_path = public as $$
declare v_name text; v_handle text; v_id text; v_imgs text[];
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if coalesce(trim(p_content), '') = '' then raise exception 'empty'; end if;
  select coalesce(nullif(p.full_name::text, ''), p.username::text), p.username::text into v_name, v_handle
    from public.profiles p where p.id::text = p_user::text and coalesce(p.official, false);
  if not found then raise exception 'not_official'; end if;
  v_imgs := case when p_images is null or array_length(p_images, 1) is null then null else p_images[1:4] end;
  insert into public.posts (user_id, author_name, author_handle, content_ku, category, likes,
                            image_url, image_urls, location_name, poll, thread_id, thread_pos)
  values (p_user, v_name, '@' || regexp_replace(v_handle, '^@+', ''), left(trim(p_content), 2000), 'Giştî', 0,
          case when v_imgs is null then null else v_imgs[1] end,
          case when v_imgs is not null and array_length(v_imgs, 1) > 1 then v_imgs else null end,
          nullif(left(trim(coalesce(p_place, '')), 80), ''), p_poll, p_thread, p_pos)
  returning id::text into v_id;
  return v_id;
end $$;
revoke all on function public.admin_post_as(uuid, text, text[], text, jsonb, uuid, int) from public;
grant execute on function public.admin_post_as(uuid, text, text[], text, jsonb, uuid, int) to authenticated;

-- edit an official account's profile (null = keep the current value; empty text clears it)
create or replace function public.admin_update_official(
  p_user uuid, p_full_name text default null, p_bio text default null, p_location text default null,
  p_avatar text default null, p_cover text default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if not exists (select 1 from public.profiles where id::text = p_user::text and coalesce(official, false)) then
    raise exception 'not_official';
  end if;
  update public.profiles set
    full_name  = case when p_full_name is null then full_name else left(trim(p_full_name), 60) end,
    bio        = case when p_bio is null then bio else left(trim(p_bio), 300) end,
    location   = case when p_location is null then location else left(trim(p_location), 60) end,
    avatar_url = case when p_avatar is null then avatar_url else nullif(trim(p_avatar), '') end,
    cover_url  = case when p_cover is null then cover_url else nullif(trim(p_cover), '') end
  where id::text = p_user::text;
end $$;
revoke all on function public.admin_update_official(uuid, text, text, text, text, text) from public;
grant execute on function public.admin_update_official(uuid, text, text, text, text, text) to authenticated;

commit;
