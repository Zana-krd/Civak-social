-- Rupel: delete the three old test posts (ids 1, 2, 3 — no user id, handle @zana2ibrahin).
-- A copy is saved first in public._orphan_backup_posts / _orphan_backup_comments
-- (restore with orphans_restore.sql). Run in the Supabase SQL Editor.
begin;

create table if not exists public._orphan_backup_posts as select * from public.posts where false;
create table if not exists public._orphan_backup_comments as select * from public.comments where false;

insert into public._orphan_backup_posts
select p.* from public.posts p
where p.user_id is null and p.id::text in ('1','2','3')
  and not exists (select 1 from public._orphan_backup_posts b where b.id::text = p.id::text);

insert into public._orphan_backup_comments
select c.* from public.comments c
where c.post_id::text in ('1','2','3')
  and not exists (select 1 from public._orphan_backup_comments b where b.id::text = c.id::text);

do $$
declare child text;
begin
  foreach child in array array['comments','post_likes','bookmarks','poll_votes','notifications'] loop
    if to_regclass('public.' || child) is not null then
      begin
        execute format('delete from public.%I where post_id::text in (''1'',''2'',''3'')', child);
      exception when others then
        raise warning 'delete %: %', child, sqlerrm;
      end;
    end if;
  end loop;
end $$;

delete from public.posts where user_id is null and id::text in ('1','2','3');

commit;

-- check: should return 0 rows
select id, author_handle from public.posts where user_id is null;
