-- Rich posting from official accounts: images, place, poll, thread (Rêz). Quotes are plain text inside the post, as in the app.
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

commit;
