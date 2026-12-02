-- Rupel: change @username once every 30 days. The old name is reserved for 90 days.
-- Run in the Supabase SQL Editor. Undo: username_change_undo.sql

alter table public.profiles add column if not exists username_changed_at timestamptz;

create table if not exists public.username_history (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  old_username text not null,
  changed_at timestamptz not null default now()
);
create index if not exists username_history_old_idx on public.username_history (lower(old_username), changed_at);
alter table public.username_history enable row level security;
-- no policies on purpose: only the functions below read or write this table

create or replace function public.username_next_change()
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select username_changed_at + interval '30 days' from public.profiles where id = auth.uid();
$$;

create or replace function public.change_username(p_new text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  v_new text := lower(trim(both '@ ' from coalesce(p_new, '')));
  v_old text;
  v_last timestamptz;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if v_new !~ '^[a-z0-9_.]{3,20}$' then raise exception 'invalid'; end if;

  select lower(username), username_changed_at into v_old, v_last from public.profiles where id = me;
  if v_old is null then raise exception 'no_profile'; end if;
  if v_old = v_new then raise exception 'same'; end if;

  if v_last is not null and v_last > now() - interval '30 days' then
    raise exception 'too_soon:%', to_char(v_last + interval '30 days', 'YYYY-MM-DD');
  end if;

  if exists (select 1 from public.profiles where lower(username) = v_new and id <> me) then
    raise exception 'taken';
  end if;
  if exists (
    select 1 from public.username_history
    where lower(old_username) = v_new and user_id <> me and changed_at > now() - interval '90 days'
  ) then
    raise exception 'taken';
  end if;

  update public.profiles set username = v_new, username_changed_at = now() where id = me;
  insert into public.username_history (user_id, old_username) values (me, v_old);

  -- the @name is stored as text in several tables: keep them all in sync
  begin
    update public.posts set author_handle = '@' || v_new
    where user_id = me or (user_id is null and lower(author_handle) in ('@' || v_old, v_old));
  exception when others then raise notice 'posts: %', sqlerrm; end;
  begin
    update public.comments set author_handle = '@' || v_new
    where user_id = me or (user_id is null and lower(author_handle) in ('@' || v_old, v_old));
  exception when others then raise notice 'comments: %', sqlerrm; end;
  begin
    update public.follows set follower_handle = '@' || v_new
    where follower_id = me or (follower_id is null and lower(follower_handle) in ('@' || v_old, v_old));
  exception when others then raise notice 'follows (follower): %', sqlerrm; end;
  begin
    update public.follows set following_handle = '@' || v_new
    where following_id = me or (following_id is null and lower(following_handle) in ('@' || v_old, v_old));
  exception when others then raise notice 'follows (following): %', sqlerrm; end;
  begin
    update auth.users
    set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('username', v_new)
    where id = me;
  exception when others then raise notice 'auth metadata: %', sqlerrm; end;

  return v_new;
end;
$$;

revoke all on function public.change_username(text) from public;
revoke all on function public.username_next_change() from public;
grant execute on function public.change_username(text) to authenticated;
grant execute on function public.username_next_change() to authenticated;
