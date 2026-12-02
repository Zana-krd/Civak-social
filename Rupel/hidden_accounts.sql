-- "Hidden from discovery": a hidden account is not shown in follow suggestions, people search or @mention lists.
-- It still works normally and its profile page opens for anyone who knows the exact handle.
-- Admin accounts are hidden automatically. Run once in the Supabase SQL Editor. Undo: hidden_accounts_undo.sql
begin;

alter table public.profiles add column if not exists hidden boolean not null default false;

-- only an admin (or the SQL Editor) can change the flag; normal users cannot hide or unhide themselves
create or replace function public._guard_profile_hidden()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and not public.is_admin() then new.hidden := false; end if;
  elsif new.hidden is distinct from old.hidden then
    if auth.uid() is not null and not public.is_admin() then new.hidden := old.hidden; end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard_hidden on public.profiles;
create trigger profiles_guard_hidden before insert or update on public.profiles
  for each row execute function public._guard_profile_hidden();

-- every admin is hidden automatically (now and in the future)
update public.profiles set hidden = true where id in (select user_id from public.admins);
create or replace function public._hide_new_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set hidden = true where id::text = new.user_id::text;
  return new;
end $$;
drop trigger if exists admins_hide_profile on public.admins;
create trigger admins_hide_profile after insert on public.admins
  for each row execute function public._hide_new_admin();

create or replace function public.admin_set_hidden(p_user uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.profiles set hidden = coalesce(p_hidden, false) where id::text = p_user::text;
end $$;
revoke all on function public.admin_set_hidden(uuid, boolean) from public;
grant execute on function public.admin_set_hidden(uuid, boolean) to authenticated;

-- admin_users now also returns the flag
drop function if exists public.admin_users(text, int);
create or replace function public.admin_users(p_query text default '', p_limit int default 50)
returns table (
  id uuid, username text, email text, created_at timestamptz, last_sign_in_at timestamptz,
  posts bigint, comments bigint, is_admin boolean, banned boolean, ban_until timestamptz, ban_reason text, hidden boolean
) language plpgsql stable security definer set search_path = public as $$
declare q text := '%' || lower(coalesce(p_query, '')) || '%';
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
  select u.id, coalesce(p.username::text, ''), u.email::text, u.created_at, u.last_sign_in_at,
         (select count(*) from public.posts x where x.user_id::text = u.id::text),
         (select count(*) from public.comments c where c.user_id::text = u.id::text),
         exists (select 1 from public.admins a where a.user_id = u.id),
         public.is_banned(u.id), b.until, b.reason, coalesce(p.hidden, false)
  from auth.users u
  left join public.profiles p on p.id::text = u.id::text
  left join public.user_bans b on b.user_id = u.id and (b.until is null or b.until > now())
  where lower(coalesce(p.username::text, '')) like q or lower(coalesce(u.email::text, '')) like q
  order by u.created_at desc
  limit greatest(1, least(p_limit, 200));
end $$;
revoke all on function public.admin_users(text, int) from public;
grant execute on function public.admin_users(text, int) to authenticated;

commit;
