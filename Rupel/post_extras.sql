-- Rupel: post extras = location, polls, Rêz (threads), several images
-- Run once in Supabase -> SQL Editor (click inside the editor first so nothing is selected, then Run).
-- Undo: post_extras_undo.sql
-- Only ADDS columns / a table / functions. Nothing existing is changed.
begin;

-- 1) new optional columns on posts
alter table public.posts
  add column if not exists location_name text,
  add column if not exists poll jsonb,
  add column if not exists thread_id uuid,
  add column if not exists thread_pos integer,
  add column if not exists image_urls text[];

create index if not exists posts_thread_idx on public.posts (thread_id, thread_pos) where thread_id is not null;

-- 2) validation of the new columns (on insert, and when they are changed)
create or replace function public.posts_validate_extras()
returns trigger language plpgsql set search_path = public as $$
declare opt jsonb; n integer;
begin
  if new.location_name is not null and char_length(new.location_name) > 80 then
    raise exception 'Location is too long';
  end if;
  if new.image_urls is not null and coalesce(array_length(new.image_urls, 1), 0) > 4 then
    raise exception 'At most 4 images';
  end if;
  if new.thread_pos is not null and (new.thread_pos < 0 or new.thread_pos > 30) then
    raise exception 'Thread position out of range';
  end if;
  if new.poll is not null then
    if jsonb_typeof(new.poll -> 'options') <> 'array' then raise exception 'Poll needs options'; end if;
    n := jsonb_array_length(new.poll -> 'options');
    if n < 2 or n > 4 then raise exception 'Poll needs 2 to 4 options'; end if;
    for opt in select * from jsonb_array_elements(new.poll -> 'options') loop
      if jsonb_typeof(opt) <> 'string' or char_length(opt #>> '{}') < 1 or char_length(opt #>> '{}') > 60 then
        raise exception 'Poll option must be 1 to 60 characters';
      end if;
    end loop;
    if (new.poll ->> 'ends_at') is null then raise exception 'Poll needs an end time'; end if;
    -- the poll itself can not be edited after it was created
    if tg_op = 'UPDATE' and new.poll is distinct from old.poll and auth.uid() is not null then
      raise exception 'A poll can not be changed';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists posts_validate_extras on public.posts;
create trigger posts_validate_extras before insert or update on public.posts
  for each row execute function public.posts_validate_extras();

-- 3) poll votes: one vote per user per poll, can not be changed or removed
create table if not exists public.poll_votes (
  post_id bigint not null,
  user_id uuid not null default auth.uid(),
  option_idx smallint not null check (option_idx between 0 and 3),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.poll_votes enable row level security;
drop policy if exists poll_votes_select_own on public.poll_votes;
create policy poll_votes_select_own on public.poll_votes for select to authenticated using (user_id = auth.uid());
-- (no insert/update/delete policies: votes are written only by vote_poll below)

create or replace function public.vote_poll(p_post_id bigint, p_option integer)
returns table (opt_idx integer, vote_count integer)
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); pl jsonb; n integer;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select poll into pl from public.posts where id = p_post_id;
  if pl is null then raise exception 'No poll on this post'; end if;
  n := jsonb_array_length(pl -> 'options');
  if p_option < 0 or p_option >= n then raise exception 'Bad option'; end if;
  if (pl ->> 'ends_at')::timestamptz < now() then raise exception 'Poll has ended'; end if;
  insert into public.poll_votes (post_id, user_id, option_idx) values (p_post_id, uid, p_option)
    on conflict (post_id, user_id) do nothing;
  return query select r.option_idx, r.votes from public.poll_results(array[p_post_id]) r;
end $$;

-- counts only (never who voted)
create or replace function public.poll_results(p_ids bigint[])
returns table (post_id bigint, option_idx integer, votes integer)
language sql stable security definer set search_path = public as $$
  select post_id, option_idx::integer, count(*)::integer
  from public.poll_votes where post_id = any(p_ids)
  group by post_id, option_idx;
$$;

revoke all on function public.vote_poll(bigint, integer) from public;
grant execute on function public.vote_poll(bigint, integer) to authenticated;
grant execute on function public.poll_results(bigint[]) to anon, authenticated;

commit;
