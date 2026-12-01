-- Rupel: fix Rêz (post series) — posts.thread_id must be uuid.
-- The error "invalid input syntax for type bigint: <uuid>" means thread_id already
-- existed as bigint, so post_extras.sql skipped creating it. Run in Supabase SQL Editor.
do $$
declare t text; n bigint;
begin
  select data_type into t from information_schema.columns
   where table_schema='public' and table_name='posts' and column_name='thread_id';
  if t is null then
    alter table public.posts add column thread_id uuid;
  elsif t <> 'uuid' then
    execute 'select count(*) from public.posts where thread_id is not null' into n;
    if n > 0 then
      raise exception 'thread_id is % and holds % rows; not changing automatically', t, n;
    end if;
    drop index if exists public.posts_thread_idx;
    alter table public.posts drop column thread_id;
    alter table public.posts add column thread_id uuid;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='posts' and column_name='thread_pos') then
    alter table public.posts add column thread_pos integer not null default 0;
  end if;
end $$;
create index if not exists posts_thread_idx on public.posts (thread_id, thread_pos) where thread_id is not null;
select column_name, data_type from information_schema.columns
 where table_schema='public' and table_name='posts' and column_name in ('thread_id','thread_pos');
