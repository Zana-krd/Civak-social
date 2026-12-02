-- Interaction as an official account, from the admin panel: inbox (2 sections), comment, like, repost, follow.
-- Run once (after official_composer.sql). Undo: official_interact_undo.sql
begin;

create or replace function public._assert_official(p_user uuid)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if not exists (select 1 from public.profiles where id::text = p_user::text and coalesce(official, false)) then
    raise exception 'not_official';
  end if;
end $$;
revoke all on function public._assert_official(uuid) from public;

-- inbox, last 30 days: section 'reply' (comments and @mentions) and section 'admin' (moderation notices)
create or replace function public.admin_official_inbox(p_user uuid)
returns table (section text, id text, kind text, actor_handle text, post_id text, preview text, is_read boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._assert_official(p_user);
  return query
  select * from (
    select 'reply'::text as section, n.id::text as id, n.type::text as kind,
           coalesce('@' || regexp_replace(a.username::text, '^@+', ''), '') as actor_handle,
           n.post_id::text as post_id,
           (select left(c.content::text, 160) from public.comments c
             where c.post_id::text = n.post_id::text and c.user_id::text = n.actor_id::text
             order by c.created_at desc limit 1) as preview,
           coalesce(n.is_read, false) as is_read, n.created_at
      from public.notifications n left join public.profiles a on a.id::text = n.actor_id::text
     where n.recipient_id::text = p_user::text and n.type in ('comment', 'mention')
       and n.created_at > now() - interval '30 days'
    union all
    select 'admin', m.id::text, m.kind, '', coalesce(m.ref, ''), coalesce(nullif(m.reason, ''), m.preview), m.is_read, m.created_at
      from public.mod_notices m
     where m.user_id::text = p_user::text and m.created_at > now() - interval '30 days'
  ) t order by t.created_at desc limit 100;
end $$;
revoke all on function public.admin_official_inbox(uuid) from public;
grant execute on function public.admin_official_inbox(uuid) to authenticated;

create or replace function public.admin_official_unread()
returns table (user_id uuid, replies bigint, admin bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
  select p.id,
    (select count(*) from public.notifications n where n.recipient_id::text = p.id::text and n.type in ('comment','mention')
       and not coalesce(n.is_read, false) and n.created_at > now() - interval '30 days'),
    (select count(*) from public.mod_notices m where m.user_id::text = p.id::text and not m.is_read and m.created_at > now() - interval '30 days')
  from public.profiles p where coalesce(p.official, false);
end $$;
revoke all on function public.admin_official_unread() from public;
grant execute on function public.admin_official_unread() to authenticated;

create or replace function public.admin_official_mark_read(p_user uuid, p_section text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._assert_official(p_user);
  if p_section = 'reply' then
    update public.notifications set is_read = true
     where recipient_id::text = p_user::text and type in ('comment', 'mention') and not coalesce(is_read, false);
  elsif p_section = 'admin' then
    update public.mod_notices set is_read = true where user_id::text = p_user::text and not is_read;
  end if;
end $$;
revoke all on function public.admin_official_mark_read(uuid, text) from public;
grant execute on function public.admin_official_mark_read(uuid, text) to authenticated;

-- comment / reply (a reply is a comment that starts with the @handle of the person)
create or replace function public.admin_comment_as(p_user uuid, p_post bigint, p_content text)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text; v_handle text; v_owner uuid;
begin
  perform public._assert_official(p_user);
  if coalesce(trim(p_content), '') = '' then raise exception 'empty'; end if;
  select coalesce(nullif(full_name::text, ''), username::text), username::text into v_name, v_handle
    from public.profiles where id::text = p_user::text;
  select user_id into v_owner from public.posts where id = p_post;
  if not found then raise exception 'post_not_found'; end if;
  insert into public.comments (post_id, user_id, author_name, author_handle, content)
  values (p_post, p_user, v_name, '@' || regexp_replace(v_handle, '^@+', ''), left(trim(p_content), 1000));
  if v_owner is not null and v_owner::text <> p_user::text then
    insert into public.notifications (recipient_id, actor_id, type, post_id, message, is_read)
    values (v_owner, p_user, 'comment', p_post, left(trim(p_content), 60), false);
  end if;
end $$;
revoke all on function public.admin_comment_as(uuid, bigint, text) from public;
grant execute on function public.admin_comment_as(uuid, bigint, text) to authenticated;

-- like / unlike a post (same bookkeeping as toggle_like)
create or replace function public.admin_like_as(p_user uuid, p_post bigint)
returns boolean language plpgsql security definer set search_path = public as $$
declare existed boolean; v_owner uuid;
begin
  perform public._assert_official(p_user);
  select user_id into v_owner from public.posts where id = p_post;
  if not found then raise exception 'post_not_found'; end if;
  delete from public.post_likes where post_id = p_post and user_id = p_user;
  if found then existed := true;
  else
    existed := false;
    insert into public.post_likes (post_id, user_id) values (p_post, p_user) on conflict do nothing;
  end if;
  perform set_config('rupel.likes_rpc', '1', true);
  update public.posts p
     set likes = greatest(0, coalesce(p.likes, 0) + case when existed then -1 else 1 end),
         likes_count = greatest(0, coalesce(p.likes_count, 0) + case when existed then -1 else 1 end)
   where p.id = p_post;
  perform set_config('rupel.likes_rpc', '', true);
  if not existed and v_owner is not null and v_owner::text <> p_user::text then
    insert into public.notifications (recipient_id, actor_id, type, post_id, message, is_read)
    values (v_owner, p_user, 'like', p_post, '', false);
  end if;
  return not existed;
end $$;
revoke all on function public.admin_like_as(uuid, bigint) from public;
grant execute on function public.admin_like_as(uuid, bigint) to authenticated;

-- repost (same text format as the app: body + blank line + 🔁 @handle)
create or replace function public.admin_repost_as(p_user uuid, p_post bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text; v_handle text; v_body text; v_orig text; v_owner uuid;
begin
  perform public._assert_official(p_user);
  select coalesce(nullif(full_name::text, ''), username::text), username::text into v_name, v_handle
    from public.profiles where id::text = p_user::text;
  select coalesce(content_ku::text, ''), author_handle::text, user_id into v_body, v_orig, v_owner from public.posts where id = p_post;
  if not found then raise exception 'post_not_found'; end if;
  insert into public.posts (user_id, author_name, author_handle, content_ku, category, likes)
  values (p_user, v_name, '@' || regexp_replace(v_handle, '^@+', ''),
          left(case when coalesce(v_orig, '') <> '' then v_body || E'\n\n🔁 ' || v_orig else v_body end, 2000), 'Giştî', 0);
  if v_owner is not null and v_owner::text <> p_user::text then
    insert into public.notifications (recipient_id, actor_id, type, post_id, message, is_read)
    values (v_owner, p_user, 'repost', p_post, '', false);
  end if;
end $$;
revoke all on function public.admin_repost_as(uuid, bigint) from public;
grant execute on function public.admin_repost_as(uuid, bigint) to authenticated;

-- follow / unfollow
create or replace function public.admin_follow_as(p_user uuid, p_target uuid, p_follow boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._assert_official(p_user);
  if p_target::text = p_user::text then raise exception 'self'; end if;
  if coalesce(p_follow, true) then
    insert into public.follows (follower_id, following_id) values (p_user, p_target)
    on conflict (follower_id, following_id) do nothing;
    insert into public.notifications (recipient_id, actor_id, type, message, is_read)
    values (p_target, p_user, 'follow', '', false);
  else
    delete from public.follows where follower_id::text = p_user::text and following_id::text = p_target::text;
  end if;
end $$;
revoke all on function public.admin_follow_as(uuid, uuid, boolean) from public;
grant execute on function public.admin_follow_as(uuid, uuid, boolean) to authenticated;

commit;
