-- Rupel: clean the test data.
--   A) deletes the two test ACCOUNTS completely (login + profile + everything they own)  -> NOT reversible
--   B) deletes every remaining post and comment of ALL accounts so the feed is empty    -> reversible (backup)
-- Nothing else is touched: no settings, no code, no follows, no profiles of the other accounts.
--
-- BEFORE RUNNING: replace the two e-mails below (lines marked  <-- EDIT ) with the two test accounts.
-- If an e-mail matches nothing, the script stops and changes nothing.
-- Both of those accounts will be deleted, so if one of them is the current admin you will lose panel access
-- until you create the new admin account and run make_admin.sql for it.
--
-- Backup of the removed posts/comments: public._cleanup_backup_posts / _cleanup_backup_comments
-- (restore with clean_test_restore.sql). Run in the Supabase SQL Editor.
begin;

create table if not exists public._cleanup_backup_posts as select * from public.posts where false;
create table if not exists public._cleanup_backup_comments as select * from public.comments where false;
alter table public._cleanup_backup_posts enable row level security;
alter table public._cleanup_backup_comments enable row level security;

insert into public._cleanup_backup_posts
select p.* from public.posts p
where not exists (select 1 from public._cleanup_backup_posts b where b.id::text = p.id::text);
insert into public._cleanup_backup_comments
select c.* from public.comments c
where not exists (select 1 from public._cleanup_backup_comments b where b.id::text = c.id::text);

do $$
declare
  v_emails text[] := array[
    'PUT-TEST-EMAIL-1@example.com',     -- <-- EDIT
    'PUT-TEST-EMAIL-2@example.com'      -- <-- EDIT
  ];
  r record;
  n int := 0;
  child text;
begin
  -- A) delete the test accounts
  for r in select id, email from auth.users where lower(email) = any (select lower(e) from unnest(v_emails) e) loop
    perform public._purge_user(r.id);
    n := n + 1;
    raise notice 'deleted account %', r.email;
  end loop;
  if n = 0 then
    raise exception 'No account matched the e-mails you typed. Nothing was changed.';
  end if;

  -- B) remove everything left in the feed
  foreach child in array array['comments','post_likes','bookmarks','poll_votes','notifications'] loop
    if to_regclass('public.' || child) is not null then
      begin
        if child = 'notifications' then
          execute 'delete from public.notifications where post_id is not null';
        else
          execute format('delete from public.%I', child);
        end if;
      exception when others then
        raise warning 'delete %: %', child, sqlerrm;
      end;
    end if;
  end loop;

  if to_regclass('public.promoted_posts') is not null then delete from public.promoted_posts; end if;
  if to_regclass('public.mod_notices') is not null then delete from public.mod_notices; end if;
  if to_regclass('public.reports') is not null then delete from public.reports where target_type in ('post','comment'); end if;

  delete from public.posts;
end $$;

commit;

-- check: both should be 0, and the remaining accounts should still be listed
select (select count(*) from public.posts) as posts_left, (select count(*) from public.comments) as comments_left;
select coalesce(p.username, '?') as username, u.email from auth.users u left join public.profiles p on p.id = u.id order by u.created_at;
