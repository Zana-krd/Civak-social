-- Comment likes + replies (one level, like Facebook).
-- Run once in the Supabase SQL Editor BEFORE merging the PR. Undo: comment_like_reply_undo.sql
begin;

-- parent_id (reply to a top-level comment) and the likes table; the id type follows comments.id
do $$
declare t text;
begin
  select format_type(atttypid, atttypmod) into t
    from pg_attribute where attrelid = 'public.comments'::regclass and attname = 'id' and not attisdropped;
  execute format('alter table public.comments add column if not exists parent_id %s references public.comments(id) on delete cascade', t);
  execute format('create table if not exists public.comment_likes (
    comment_id %s not null references public.comments(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (comment_id, user_id))', t);
end $$;

create index if not exists comments_parent_id_idx on public.comments (parent_id);

alter table public.comment_likes enable row level security;
drop policy if exists "comment_likes read" on public.comment_likes;
create policy "comment_likes read" on public.comment_likes for select using (true);
drop policy if exists "comment_likes insert own" on public.comment_likes;
create policy "comment_likes insert own" on public.comment_likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "comment_likes delete own" on public.comment_likes;
create policy "comment_likes delete own" on public.comment_likes for delete to authenticated using (user_id = auth.uid());

commit;
