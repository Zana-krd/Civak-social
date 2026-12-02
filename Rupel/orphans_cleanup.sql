-- Rupel: remove posts/comments whose author's login no longer exists (deleted accounts).
-- Run orphans_preview.sql first. A copy of everything removed is kept in
-- public._orphan_backup_posts and public._orphan_backup_comments (restore: orphans_restore.sql).
begin;

create table if not exists public._orphan_backup_posts as select * from public.posts where false;
create table if not exists public._orphan_backup_comments as select * from public.comments where false;

insert into public._orphan_backup_posts
select p.* from public.posts p
where p.user_id is not null
  and not exists (select 1 from auth.users u where u.id::text = p.user_id::text)
  and not exists (select 1 from public._orphan_backup_posts b where b.id::text = p.id::text);

insert into public._orphan_backup_comments
select c.* from public.comments c
where ((c.user_id is not null and not exists (select 1 from auth.users u where u.id::text = c.user_id::text))
   or c.post_id::text in (select id::text from public._orphan_backup_posts))
  and not exists (select 1 from public._orphan_backup_comments b where b.id::text = c.id::text);

do $$
declare child text;
begin
  foreach child in array array['comments','post_likes','bookmarks','poll_votes','notifications'] loop
    if to_regclass('public.' || child) is not null then
      begin
        execute format('delete from public.%I where post_id::text in (select id::text from public._orphan_backup_posts)', child);
      exception when others then
        raise warning 'cleanup %: %', child, sqlerrm;
      end;
    end if;
  end loop;
end $$;

delete from public.comments c
where c.user_id is not null and not exists (select 1 from auth.users u where u.id::text = c.user_id::text);
delete from public.posts p where p.id::text in (select id::text from public._orphan_backup_posts);

commit;
