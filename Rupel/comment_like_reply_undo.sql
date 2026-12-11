-- Undo comment_like_reply.sql (deletes all comment likes and the reply links; replies stay as normal comments)
begin;
drop table if exists public.comment_likes;
drop index if exists public.comments_parent_id_idx;
alter table public.comments drop column if exists parent_id;
commit;
