-- Rupel: temporary deactivation + account deletion with a 14-day grace period.
-- Run once in Supabase -> SQL Editor (click in the editor first so nothing is selected, then Run).
-- Undo: account_state_undo.sql
--
-- How it works
--   * deactivate_me(until)  : hides the account (posts, comments, profile) from everybody else until the date.
--   * request_delete_me()   : same hiding for 14 days; if the user does not come back, the account is deleted for good.
--   * reactivate_me()       : called by the app on every sign-in; it ends deactivation or cancels a pending deletion.
--   * purge_expired_accounts(): deletes accounts whose 14 days are over. Scheduled daily with pg_cron when available;
--                              the app also calls it once per visit by signed-in users as a fallback (harmless: it only
--                              touches accounts whose grace period already ended).
--   * Hiding is enforced in the database (restrictive RLS policies) for posts, comments and profiles.
--   * Pictures uploaded to storage are NOT removed by the purge (they are just files nobody links to anymore).

create table if not exists public.account_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  deactivated_until timestamptz,
  delete_after timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.account_state enable row level security;
drop policy if exists account_state_select_own on public.account_state;
create policy account_state_select_own on public.account_state
  for select to authenticated using (user_id = auth.uid());
-- no insert/update/delete policies on purpose: changes only go through the functions below.

create or replace function public.is_deactivated(p_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.account_state s
    where s.user_id = p_uid and s.deactivated_until is not null and s.deactivated_until > now()
  );
$$;
grant execute on function public.is_deactivated(uuid) to anon, authenticated;

create or replace function public.hidden_accounts()
returns setof uuid language sql stable security definer set search_path = public as $$
  select s.user_id from public.account_state s
  where s.deactivated_until is not null and s.deactivated_until > now()
    and s.user_id is distinct from auth.uid();
$$;
grant execute on function public.hidden_accounts() to anon, authenticated;

create or replace function public.deactivate_me(p_until timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_until is null or p_until <= now() or p_until > now() + interval '366 days' then
    raise exception 'invalid date';
  end if;
  insert into public.account_state (user_id, deactivated_until, delete_after)
  values (auth.uid(), p_until, null)
  on conflict (user_id) do update
    set deactivated_until = excluded.deactivated_until, delete_after = null, updated_at = now();
end $$;
revoke all on function public.deactivate_me(timestamptz) from public, anon;
grant execute on function public.deactivate_me(timestamptz) to authenticated;

create or replace function public.request_delete_me()
returns void language plpgsql security definer set search_path = public as $$
declare v timestamptz := now() + interval '14 days';
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.account_state (user_id, deactivated_until, delete_after)
  values (auth.uid(), v, v)
  on conflict (user_id) do update
    set deactivated_until = excluded.deactivated_until, delete_after = excluded.delete_after, updated_at = now();
end $$;
revoke all on function public.request_delete_me() from public, anon;
grant execute on function public.request_delete_me() to authenticated;

create or replace function public.reactivate_me()
returns boolean language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if auth.uid() is null then return false; end if;
  update public.account_state
     set deactivated_until = null, delete_after = null, updated_at = now()
   where user_id = auth.uid()
     and (deactivated_until is not null or delete_after is not null)
     and (delete_after is null or delete_after > now());
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.reactivate_me() from public, anon;
grant execute on function public.reactivate_me() to authenticated;

-- internal: remove everything that belongs to one user, then the login itself
create or replace function public._purge_user(p_uid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare t record; child text;
begin
  -- things other people attached to this user's posts
  foreach child in array array['comments','post_likes','bookmarks','poll_votes','notifications'] loop
    if to_regclass('public.' || child) is not null then
      begin
        execute format('delete from public.%I where post_id in (select id from public.posts where user_id = $1)', child) using p_uid;
      exception when others then
        raise warning 'purge % post rows: %', child, sqlerrm;
      end;
    end if;
  end loop;
  -- rows that carry the user id in a known column
  for t in
    select c.table_name, c.column_name
    from information_schema.columns c
    join information_schema.tables tb
      on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
    where c.table_schema = 'public'
      and c.data_type = 'uuid'
      and c.column_name in ('user_id','author_id','follower_id','following_id','blocker_id','blocked_id',
                            'muter_id','muted_id','reporter_id','target_user_id','favorite_id','actor_id','recipient_id')
      and c.table_name not in ('posts','profiles','account_state')
  loop
    begin
      execute format('delete from public.%I where %I = $1', t.table_name, t.column_name) using p_uid;
    exception when others then
      raise warning 'purge %.%: %', t.table_name, t.column_name, sqlerrm;
    end;
  end loop;
  delete from public.posts where user_id = p_uid;
  delete from public.profiles where id = p_uid;
  delete from auth.users where id = p_uid;
end $$;
revoke all on function public._purge_user(uuid) from public, anon, authenticated;

create or replace function public.purge_expired_accounts()
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  for r in select user_id from public.account_state where delete_after is not null and delete_after < now() loop
    begin
      perform public._purge_user(r.user_id);
      n := n + 1;
    exception when others then
      raise warning 'purge failed for %: %', r.user_id, sqlerrm;
    end;
  end loop;
  return n;
end $$;
revoke all on function public.purge_expired_accounts() from public, anon;
grant execute on function public.purge_expired_accounts() to authenticated;

-- hide deactivated accounts from everybody else (only if RLS is already ON for the table)
do $$
declare t text;
begin
  foreach t in array array['posts','comments'] loop
    if exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
               where n.nspname = 'public' and c.relname = t and c.relrowsecurity) then
      execute format('drop policy if exists hide_deactivated on public.%I', t);
      execute format('create policy hide_deactivated on public.%I as restrictive for select using (user_id = auth.uid() or not public.is_deactivated(user_id))', t);
    else
      raise notice 'RLS is OFF on public.% - hiding is only done by the app for this table', t;
    end if;
  end loop;
  if exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'public' and c.relname = 'profiles' and c.relrowsecurity) then
    drop policy if exists hide_deactivated on public.profiles;
    create policy hide_deactivated on public.profiles as restrictive for select
      using (id = auth.uid() or not public.is_deactivated(id));
  else
    raise notice 'RLS is OFF on public.profiles - hiding is only done by the app for this table';
  end if;
end $$;

-- daily purge at 03:17 UTC (needs the pg_cron extension; skipped with a notice if it is not available)
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('rupel-purge-accounts', '17 3 * * *', 'select public.purge_expired_accounts()');
exception when others then
  raise notice 'pg_cron not available (%): the app-side fallback will purge instead', sqlerrm;
end $$;
