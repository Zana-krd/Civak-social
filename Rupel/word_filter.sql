-- Blocked words: a list you manage in Admin > Settings. A post or comment that contains one of them (as a whole word)
-- is rejected by the database itself (trigger), so it cannot be bypassed. Admins, and server jobs (bots/news), are exempt.
-- Run once in Supabase -> SQL Editor. Undo: word_filter_undo.sql
begin;

create table if not exists public.blocked_words (
  word text primary key,
  created_at timestamptz not null default now()
);
alter table public.blocked_words enable row level security;
revoke all on public.blocked_words from anon, authenticated;

-- lower-case, unify Arabic/Kurdish letter variants, drop diacritics/tatweel/zero-width, punctuation -> single spaces, padded with spaces
create or replace function public.wf_norm(t text)
returns text language sql immutable set search_path = public as $$
  select ' ' || btrim(regexp_replace(
    regexp_replace(
      translate(lower(coalesce(t, '')), 'يكىة', 'یکیە'),
      '[ً-ٟـ​-‏‪-‮⁠﻿]', '', 'g'),
    '[\s[:punct:]؟،؛«»…“”‘’·•]+', ' ', 'g')) || ' '
$$;

create or replace function public.wf_hit(t text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.blocked_words b
    where position(public.wf_norm(b.word) in public.wf_norm(t)) > 0
  )
$$;

-- client pre-check (so a blocked text never creates notifications): true = contains a blocked word
create or replace function public.content_blocked(p_text text)
returns boolean language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then false else public.wf_hit(p_text) end
$$;
revoke all on function public.content_blocked(text) from public;
grant execute on function public.content_blocked(text) to authenticated;

-- hard enforcement
create or replace function public.wf_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_text text;
begin
  if auth.uid() is null then return new; end if;     -- server jobs (service role)
  if public.is_admin() then return new; end if;
  if tg_table_name = 'posts' then v_text := coalesce(new.content_ku, '');
  else v_text := coalesce(new.content, ''); end if;
  if public.wf_hit(v_text) then raise exception 'blocked_word'; end if;
  return new;
end $$;

drop trigger if exists wf_guard_posts on public.posts;
create trigger wf_guard_posts before insert on public.posts for each row execute function public.wf_guard();
drop trigger if exists wf_guard_comments on public.comments;
create trigger wf_guard_comments before insert on public.comments for each row execute function public.wf_guard();

-- admin management
create or replace function public.admin_blocked_words()
returns table (word text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query select b.word, b.created_at from public.blocked_words b order by b.created_at desc;
end $$;

create or replace function public.admin_add_blocked_word(p_word text)
returns void language plpgsql security definer set search_path = public as $$
declare w text := lower(btrim(coalesce(p_word, '')));
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if length(w) < 2 or length(w) > 60 then raise exception 'bad_word'; end if;
  insert into public.blocked_words (word) values (w) on conflict do nothing;
end $$;

create or replace function public.admin_remove_blocked_word(p_word text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  delete from public.blocked_words where word = p_word;
end $$;

revoke all on function public.admin_blocked_words() from public;
revoke all on function public.admin_add_blocked_word(text) from public;
revoke all on function public.admin_remove_blocked_word(text) from public;
grant execute on function public.admin_blocked_words() to authenticated;
grant execute on function public.admin_add_blocked_word(text) to authenticated;
grant execute on function public.admin_remove_blocked_word(text) to authenticated;

commit;
