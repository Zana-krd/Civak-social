-- Undo verified_official.sql (removes the badge data, official flags and pins).
begin;
delete from public.mod_notices where kind in ('verified_granted','verified_revoked');
alter table public.mod_notices drop constraint if exists mod_notices_kind_check;
alter table public.mod_notices add constraint mod_notices_kind_check
  check (kind in ('post_removed','comment_removed','reported_post','reported_comment','reported_account'));
drop function if exists public.feed_priority();
drop function if exists public.admin_pins();
drop function if exists public.admin_pin_post(text, boolean);
drop function if exists public.admin_post_as(uuid, text);
drop function if exists public.admin_official_accounts();
drop function if exists public.admin_set_verified(uuid, boolean);
drop table if exists public.feed_pins;
drop trigger if exists profiles_guard_verified on public.profiles;
drop function if exists public._guard_profile_verified();
-- admin_users back to the hidden_accounts.sql version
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
alter table public.profiles drop column if exists verified;
alter table public.profiles drop column if exists official;
commit;
