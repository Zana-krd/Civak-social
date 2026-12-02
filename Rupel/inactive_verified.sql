-- Review list: verified accounts with no sign-in and no post for N months (default 6). The admin decides (revoke or keep).
-- Official accounts and founder accounts are never listed. Run after founder.sql. Undo: inactive_verified_undo.sql
begin;

create table if not exists public.verified_reviews (
  user_id uuid primary key,
  reviewed_at timestamptz not null default now()
);
alter table public.verified_reviews enable row level security;
revoke all on public.verified_reviews from anon, authenticated;

create or replace function public.admin_inactive_verified(p_months int default 6)
returns table (id uuid, username text, email text, last_sign_in_at timestamptz, last_post timestamptz, last_active timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare m int := greatest(1, least(coalesce(p_months, 6), 60));
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
  select t.id, t.username, t.email, t.last_sign_in_at, t.last_post, t.last_active from (
    select u.id, coalesce(p.username::text, '') as username, u.email::text as email, u.last_sign_in_at,
           (select max(x.created_at) from public.posts x where x.user_id::text = u.id::text) as last_post,
           greatest(u.last_sign_in_at, u.created_at,
                    (select max(x.created_at) from public.posts x where x.user_id::text = u.id::text)) as last_active
    from auth.users u join public.profiles p on p.id::text = u.id::text
    where coalesce(p.verified, false) and not coalesce(p.official, false) and not coalesce(p.founder, false)
  ) t
  where t.last_active < now() - make_interval(months => m)
    and not exists (select 1 from public.verified_reviews r where r.user_id = t.id and r.reviewed_at > now() - make_interval(months => m))
  order by t.last_active;
end $$;
revoke all on function public.admin_inactive_verified(int) from public;
grant execute on function public.admin_inactive_verified(int) to authenticated;

-- "keep": the account leaves the list for another N months
create or replace function public.admin_keep_verified(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  insert into public.verified_reviews (user_id) values (p_user)
  on conflict (user_id) do update set reviewed_at = now();
end $$;
revoke all on function public.admin_keep_verified(uuid) from public;
grant execute on function public.admin_keep_verified(uuid) to authenticated;

commit;
