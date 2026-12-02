-- Undo orphans_cleanup.sql: put the removed posts and comments back.
insert into public.posts select * from public._orphan_backup_posts b
 where not exists (select 1 from public.posts p where p.id::text = b.id::text);
insert into public.comments select * from public._orphan_backup_comments b
 where not exists (select 1 from public.comments c where c.id::text = b.id::text);
