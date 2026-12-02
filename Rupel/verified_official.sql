-- Verification badge + official Rûpel accounts + feed priority.
-- Run once in the Supabase SQL Editor (BEFORE merging the PR). Undo: verified_official_undo.sql
begin;

alter table public.profiles add column if not exists verified boolean not null default false;
alter table public.profiles add column if not exists official boolean not null default false;

-- only an admin (or the SQL Editor / server) can change these flags; normal users cannot grant themselves a badge
create or replace function public._guard_profile_verified()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.verified := false; new.official := false;
    else
      new.verified := old.verified; new.official := old.official;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard_verified on public.profiles;
create trigger profiles_guard_verified before insert or update on public.profiles
  for each row execute function public._guard_profile_verified();

-- notice kinds: badge granted / revoked
alter table public.mod_notices drop constraint if exists mod_notices_kind_check;
alter table public.mod_notices add constraint mod_notices_kind_check
  check (kind in ('post_removed','comment_removed','reported_post','reported_comment','reported_account','verified_granted','verified_revoked'));

-- grant / revoke the badge (the owner gets a notice; official accounts get none)
create or replace function public.admin_set_verified(p_user uuid, p_verified boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_old boolean; v_off boolean;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  select coalesce(verified, false), coalesce(official, false) into v_old, v_off from public.profiles where id::text = p_user::text;
  if not found then raise exception 'no_profile'; end if;
  if v_off and not coalesce(p_verified, false) then raise exception 'official_keeps_badge'; end if;
  update public.profiles set verified = coalesce(p_verified, false) where id::text = p_user::text;
  if not v_off and v_old is distinct from coalesce(p_verified, false) then
    insert into public.mod_notices (user_id, kind) values (p_user, case when p_verified then 'verified_granted' else 'verified_revoked' end);
  end if;
end $$;
revoke all on function public.admin_set_verified(uuid, boolean) from public;
grant execute on function public.admin_set_verified(uuid, boolean) to authenticated;

-- admin_users also returns the flags
drop function if exists public.admin_users(text, int);
create or replace function public.admin_users(p_query text default '', p_limit int default 50)
returns table (
  id uuid, username text, email text, created_at timestamptz, last_sign_in_at timestamptz,
  posts bigint, comments bigint, is_admin boolean, banned boolean, ban_until timestamptz, ban_reason text, hidden boolean,
  verified boolean, official boolean
) language plpgsql stable security definer set search_path = public as $$
declare q text := '%' || lower(coalesce(p_query, '')) || '%';
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
  select u.id, coalesce(p.username::text, ''), u.email::text, u.created_at, u.last_sign_in_at,
         (select count(*) from public.posts x where x.user_id::text = u.id::text),
         (select count(*) from public.comments c where c.user_id::text = u.id::text),
         exists (select 1 from public.admins a where a.user_id = u.id),
         public.is_banned(u.id), b.until, b.reason, coalesce(p.hidden, false),
         coalesce(p.verified, false), coalesce(p.official, false)
  from auth.users u
  left join public.profiles p on p.id::text = u.id::text
  left join public.user_bans b on b.user_id = u.id and (b.until is null or b.until > now())
  where lower(coalesce(p.username::text, '')) like q or lower(coalesce(u.email::text, '')) like q
  order by u.created_at desc
  limit greatest(1, least(p_limit, 200));
end $$;
revoke all on function public.admin_users(text, int) from public;
grant execute on function public.admin_users(text, int) to authenticated;

-- list of official accounts (admin only)
create or replace function public.admin_official_accounts()
returns table (id uuid, username text, full_name text, posts bigint, last_post timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
  select p.id, p.username::text, coalesce(p.full_name::text, ''),
         (select count(*) from public.posts x where x.user_id::text = p.id::text),
         (select max(x.created_at) from public.posts x where x.user_id::text = p.id::text)
  from public.profiles p where coalesce(p.official, false)
  order by p.username;
end $$;
revoke all on function public.admin_official_accounts() from public;
grant execute on function public.admin_official_accounts() to authenticated;

-- post as an official account (text only; looks like a normal post, no ad label)
create or replace function public.admin_post_as(p_user uuid, p_content text)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text; v_handle text;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if coalesce(trim(p_content), '') = '' then raise exception 'empty'; end if;
  select coalesce(nullif(p.full_name::text, ''), p.username::text), p.username::text into v_name, v_handle
    from public.profiles p where p.id::text = p_user::text and coalesce(p.official, false);
  if not found then raise exception 'not_official'; end if;
  insert into public.posts (user_id, author_name, author_handle, content_ku, category, likes)
  values (p_user, v_name, '@' || regexp_replace(v_handle, '^@+', ''), left(trim(p_content), 2000), 'Giştî', 0);
end $$;
revoke all on function public.admin_post_as(uuid, text) from public;
grant execute on function public.admin_post_as(uuid, text) to authenticated;

-- pinned posts (max 3) + feed priority
create table if not exists public.feed_pins (
  post_id text primary key,
  created_at timestamptz not null default now()
);
alter table public.feed_pins enable row level security;
revoke all on public.feed_pins from anon, authenticated;

create or replace function public.admin_pin_post(p_post text, p_pinned boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if coalesce(p_pinned, false) then
    if (select count(*) from public.feed_pins where post_id <> p_post) >= 3 then raise exception 'max_3_pins'; end if;
    insert into public.feed_pins (post_id) values (p_post) on conflict (post_id) do nothing;
  else
    delete from public.feed_pins where post_id = p_post;
  end if;
end $$;
revoke all on function public.admin_pin_post(text, boolean) from public;
grant execute on function public.admin_pin_post(text, boolean) to authenticated;

create or replace function public.admin_pins()
returns table (post_id text, preview text, author text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
  select f.post_id, left(p.content_ku::text, 120), p.author_handle::text, f.created_at
  from public.feed_pins f left join public.posts p on p.id::text = f.post_id
  order by f.created_at desc;
end $$;
revoke all on function public.admin_pins() from public;
grant execute on function public.admin_pins() to authenticated;

-- kind 'pin' first (newest pin first), then 'official' = posts of official accounts from the last 48 hours
create or replace function public.feed_priority()
returns table (post_id text, kind text)
language sql stable security definer set search_path = public as $$
  select t.post_id, t.kind from (
    select f.post_id, 'pin'::text as kind, 0 as grp, f.created_at as ts
      from public.feed_pins f join public.posts p on p.id::text = f.post_id
    union all
    select p.id::text, 'official', 1, p.created_at
      from public.posts p join public.profiles pr on pr.id::text = p.user_id::text
     where coalesce(pr.official, false) and p.created_at > now() - interval '48 hours'
       and not exists (select 1 from public.feed_pins f where f.post_id = p.id::text)
  ) t order by grp, ts desc;
$$;
revoke all on function public.feed_priority() from public;
grant execute on function public.feed_priority() to anon, authenticated;

commit;
