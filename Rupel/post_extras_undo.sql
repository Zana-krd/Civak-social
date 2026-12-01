begin;
drop function if exists public.vote_poll(bigint, integer);
drop function if exists public.poll_results(bigint[]);
drop table if exists public.poll_votes;
drop trigger if exists posts_validate_extras on public.posts;
drop function if exists public.posts_validate_extras();
drop index if exists public.posts_thread_idx;
alter table public.posts
  drop column if exists location_name,
  drop column if exists poll,
  drop column if exists thread_id,
  drop column if exists thread_pos,
  drop column if exists image_urls;
commit;
