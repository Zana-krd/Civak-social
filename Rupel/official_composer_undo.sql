begin;
drop function if exists public.admin_update_official(uuid, text, text, text, text, text);
drop function if exists public.admin_post_as(uuid, text, text[], text, jsonb, uuid, int);
create or replace function public.admin_post_as(p_user uuid, p_content text)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text; v_handle text;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if coalesce(trim(p_content), '') = '' then raise exception 'empty'; end if;
  select coalesce(nullif(p.full_name::text, ''), p.username::text), p.username::text into v_name, v_handle
    from public.profiles p where p.id::text = p_user::text and coalesce(p.official, false);
  if not found then raise exception 'not_official'; end if;
  insert into public.posts (user_id, author_name, author_handle, content_ku, category, likes)
  values (p_user, v_name, '@' || regexp_replace(v_handle, '^@+', ''), left(trim(p_content), 2000), 'Giştî', 0);
end $$;
revoke all on function public.admin_post_as(uuid, text) from public;
grant execute on function public.admin_post_as(uuid, text) to authenticated;
commit;
