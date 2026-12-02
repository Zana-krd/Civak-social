-- Founder tag: profiles.founder (admin-only). Setting it also gives the golden seal and hides the level pill.
-- Run once in the Supabase SQL Editor (after hide_tier.sql). Undo: founder_undo.sql
begin;

alter table public.profiles add column if not exists founder boolean not null default false;

create or replace function public._guard_profile_verified()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.verified := false; new.official := false; new.no_tier := false; new.founder := false;
    else
      new.verified := old.verified; new.official := old.official; new.no_tier := old.no_tier; new.founder := old.founder;
    end if;
  end if;
  return new;
end $$;

create or replace function public.admin_set_founder(p_user uuid, p_value boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if coalesce(p_value, false) then
    update public.profiles set founder = true, verified = true, no_tier = true where id::text = p_user::text;
  else
    update public.profiles set founder = false where id::text = p_user::text;
  end if;
end $$;
revoke all on function public.admin_set_founder(uuid, boolean) from public;
grant execute on function public.admin_set_founder(uuid, boolean) to authenticated;

drop function if exists public.admin_users(text, int);
create or replace function public.admin_users(p_query text default '', p_limit int default 50)
returns table (
  id uuid, username text, email text, created_at timestamptz, last_sign_in_at timestamptz,
  posts bigint, comments bigint, is_admin boolean, banned boolean, ban_until timestamptz, ban_reason text, hidden boolean,
  verified boolean, official boolean, no_tier boolean, founder boolean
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
         coalesce(p.verified, false), coalesce(p.official, false), coalesce(p.no_tier, false), coalesce(p.founder, false)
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
