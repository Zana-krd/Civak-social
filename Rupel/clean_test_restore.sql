-- Brings back the posts/comments removed by clean_test_data.sql (only for accounts that still exist;
-- the two deleted test accounts cannot come back).
begin;
insert into public.posts
select b.* from public._cleanup_backup_posts b
where not exists (select 1 from public.posts p where p.id::text = b.id::text)
  and (b.user_id is null or exists (select 1 from public.profiles pr where pr.id = b.user_id));
insert into public.comments
select b.* from public._cleanup_backup_comments b
where not exists (select 1 from public.comments c where c.id::text = b.id::text)
  and exists (select 1 from public.posts p where p.id::text = b.post_id::text);
commit;
select (select count(*) from public.posts) as posts, (select count(*) from public.comments) as comments;
