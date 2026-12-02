-- Rupel: admin panel phase 2 — users, bans, content browser, daily stats, site settings, announcements, ads.
-- Run admin_panel.sql first. Safe to run more than once. Run it in the Supabase SQL Editor
-- (click "Run and enable RLS" if asked). Undo: admin_v2_undo.sql
begin;

-- =====================  BANS  =====================
create table if not exists public.user_bans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  until timestamptz,                -- null = permanent
  reason text,
  created_by uuid,
  created_at timestamptz not null default now()
);
alter table public.user_bans enable row level security;   -- no policies: only the functions below touch it

create or replace function public.is_banned(p_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_bans b
                 where b.user_id = p_uid and (b.until is null or b.until > now()));
$$;
grant execute on function public.is_banned(uuid) to anon, authenticated;

-- the signed-in user can ask whether THEY are suspended (to show a notice)
create or replace function public.my_ban()
returns table (until timestamptz, reason text, permanent boolean)
language sql stable security definer set search_path = public as $$
  select b.until, b.reason, (b.until is null)
  from public.user_bans b
  where b.user_id = auth.uid() and (b.until is null or b.until > now());
$$;
grant execute on function public.my_ban() to authenticated;

-- suspended users can read, but cannot write new posts, comments or follows
-- (restrictive policies are AND-ed with the existing ones, so they can only tighten)
drop policy if exists rupel_ban_posts on public.posts;
create policy rupel_ban_posts on public.posts as restrictive for insert to authenticated
  with check (not public.is_banned(auth.uid()));
drop policy if exists rupel_ban_comments on public.comments;
create policy rupel_ban_comments on public.comments as restrictive for insert to authenticated
  with check (not public.is_banned(auth.uid()));
drop policy if exists rupel_ban_follows on public.follows;
create policy rupel_ban_follows on public.follows as restrictive for insert to authenticated
  with check (not public.is_banned(auth.uid()));

-- =====================  USERS  =====================
create or replace function public.admin_users(p_query text default '', p_limit int default 50)
returns table (
  id uuid, username text, email text, created_at timestamptz, last_sign_in_at timestamptz,
  posts bigint, comments bigint, is_admin boolean, banned boolean, ban_until timestamptz, ban_reason text
) language plpgsql stable security definer set search_path = public as $$
declare q text := '%' || lower(coalesce(p_query, '')) || '%';
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
  select u.id, coalesce(p.username::text, ''), u.email::text, u.created_at, u.last_sign_in_at,
         (select count(*) from public.posts x where x.user_id::text = u.id::text),
         (select count(*) from public.comments c where c.user_id::text = u.id::text),
         exists (select 1 from public.admins a where a.user_id = u.id),
         public.is_banned(u.id), b.until, b.reason
  from auth.users u
  left join public.profiles p on p.id::text = u.id::text
  left join public.user_bans b on b.user_id = u.id and (b.until is null or b.until > now())
  where lower(coalesce(p.username::text, '')) like q or lower(coalesce(u.email::text, '')) like q
  order by u.created_at desc
  limit greatest(1, least(p_limit, 200));
end $$;

create or replace function public.admin_ban(p_user uuid, p_days int default null, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_user = auth.uid() or exists (select 1 from public.admins where user_id = p_user) then
    raise exception 'cannot_ban_admin';
  end if;
  insert into public.user_bans (user_id, until, reason, created_by)
  values (p_user, case when p_days is null then null else now() + make_interval(days => p_days) end,
          nullif(left(p_reason, 300), ''), auth.uid())
  on conflict (user_id) do update
    set until = excluded.until, reason = excluded.reason, created_by = excluded.created_by, created_at = now();
end $$;

create or replace function public.admin_unban(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  delete from public.user_bans where user_id = p_user;
end $$;

-- delete an account and everything it owns (same routine as the user's own "delete my account")
create or replace function public.admin_delete_user(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_user = auth.uid() or exists (select 1 from public.admins where user_id = p_user) then
    raise exception 'cannot_delete_admin';
  end if;
  perform public._purge_user(p_user);
end $$;

-- =====================  CONTENT BROWSER  =====================
create or replace function public.admin_content(p_kind text default 'post', p_query text default '', p_limit int default 50)
returns table (
  id text, post_id text, author_handle text, content text, image_url text, created_at timestamptz, extra bigint
) language plpgsql stable security definer set search_path = public as $$
declare q text := '%' || lower(coalesce(p_query, '')) || '%';
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_kind = 'comment' then
    return query
    select c.id::text, c.post_id::text, c.author_handle::text, left(c.content::text, 500), null::text, c.created_at, 0::bigint
    from public.comments c
    where lower(coalesce(c.content::text, '')) like q or lower(coalesce(c.author_handle::text, '')) like q
    order by c.created_at desc limit greatest(1, least(p_limit, 200));
  else
    return query
    select p.id::text, null::text, p.author_handle::text, left(p.content_ku::text, 500), p.image_url::text, p.created_at,
           (select count(*) from public.comments c where c.post_id::text = p.id::text)
    from public.posts p
    where lower(coalesce(p.content_ku::text, '')) like q or lower(coalesce(p.author_handle::text, '')) like q
    order by p.created_at desc limit greatest(1, least(p_limit, 200));
  end if;
end $$;

-- =====================  DAILY NUMBERS (charts)  =====================
create or replace function public.admin_daily(p_days int default 30)
returns table (day date, users bigint, posts bigint, comments bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
  select d::date,
         (select count(*) from public.profiles x where x.created_at::date = d::date),
         (select count(*) from public.posts x where x.created_at::date = d::date),
         (select count(*) from public.comments x where x.created_at::date = d::date)
  from generate_series(current_date - (greatest(1, least(p_days, 90)) - 1), current_date, interval '1 day') d
  order by 1;
end $$;

-- =====================  SITE SETTINGS  =====================
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;   -- read through site_settings_public() only
insert into public.site_settings (key, value) values
  ('maintenance', '{"on": false, "ku": "", "so": ""}'::jsonb),
  ('signups_open', 'true'::jsonb)
on conflict (key) do nothing;

create or replace function public.site_settings_public()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from public.site_settings;
$$;
grant execute on function public.site_settings_public() to anon, authenticated;

create or replace function public.admin_set_setting(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_key not in ('maintenance', 'signups_open') then raise exception 'bad_key'; end if;
  insert into public.site_settings (key, value, updated_at) values (p_key, p_value, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;

-- =====================  ANNOUNCEMENTS (official notices from the team)  =====================
create table if not exists public.announcements (
  id bigint generated always as identity primary key,
  title_ku text, title_so text,
  body_ku text, body_so text,
  level text not null default 'info' check (level in ('info','warning','success')),
  link_url text check (link_url is null or link_url ~ '^https://'),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
drop policy if exists announcements_read on public.announcements;
create policy announcements_read on public.announcements for select to anon, authenticated
  using (active and starts_at <= now() and (ends_at is null or ends_at > now()));

create or replace function public.admin_announcements()
returns setof public.announcements language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query select * from public.announcements order by created_at desc limit 100;
end $$;

create or replace function public.admin_save_announcement(
  p_id bigint, p_title_ku text, p_title_so text, p_body_ku text, p_body_so text,
  p_level text, p_link_url text, p_ends_at timestamptz, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_id is null then
    insert into public.announcements (title_ku, title_so, body_ku, body_so, level, link_url, ends_at, active)
    values (nullif(p_title_ku,''), nullif(p_title_so,''), nullif(p_body_ku,''), nullif(p_body_so,''),
            coalesce(p_level,'info'), nullif(p_link_url,''), p_ends_at, coalesce(p_active, true));
  else
    update public.announcements set
      title_ku = nullif(p_title_ku,''), title_so = nullif(p_title_so,''),
      body_ku = nullif(p_body_ku,''), body_so = nullif(p_body_so,''),
      level = coalesce(p_level,'info'), link_url = nullif(p_link_url,''),
      ends_at = p_ends_at, active = coalesce(p_active, true)
    where id = p_id;
  end if;
end $$;

create or replace function public.admin_delete_announcement(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  delete from public.announcements where id = p_id;
end $$;

-- =====================  ADS (paid, clearly labelled "sponsored" in the app)  =====================
create table if not exists public.ads (
  id bigint generated always as identity primary key,
  advertiser text not null,
  title text not null,
  body text,
  image_url text check (image_url is null or image_url ~ '^https://'),
  link_url text not null check (link_url ~ '^https://'),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default true,
  max_impressions bigint,
  impressions bigint not null default 0,
  clicks bigint not null default 0,
  created_at timestamptz not null default now()
);
alter table public.ads enable row level security;   -- no policies: the app reads through active_ads()

create or replace function public.active_ads()
returns table (id bigint, advertiser text, title text, body text, image_url text, link_url text)
language sql stable security definer set search_path = public as $$
  select a.id, a.advertiser, a.title, a.body, a.image_url, a.link_url
  from public.ads a
  where a.active and a.starts_at <= now() and (a.ends_at is null or a.ends_at > now())
    and (a.max_impressions is null or a.impressions < a.max_impressions)
  order by a.id desc limit 10;
$$;
grant execute on function public.active_ads() to anon, authenticated;

create or replace function public.ad_event(p_id bigint, p_kind text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_kind = 'view' then
    update public.ads set impressions = impressions + 1 where id = p_id and active;
  elsif p_kind = 'click' then
    update public.ads set clicks = clicks + 1 where id = p_id and active;
  end if;
end $$;
grant execute on function public.ad_event(bigint, text) to anon, authenticated;

create or replace function public.admin_ads()
returns setof public.ads language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query select * from public.ads order by created_at desc limit 100;
end $$;

create or replace function public.admin_save_ad(
  p_id bigint, p_advertiser text, p_title text, p_body text, p_image_url text, p_link_url text,
  p_ends_at timestamptz, p_active boolean, p_max_impressions bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_id is null then
    insert into public.ads (advertiser, title, body, image_url, link_url, ends_at, active, max_impressions)
    values (p_advertiser, p_title, nullif(p_body,''), nullif(p_image_url,''), p_link_url, p_ends_at, coalesce(p_active, true), p_max_impressions);
  else
    update public.ads set advertiser = p_advertiser, title = p_title, body = nullif(p_body,''),
      image_url = nullif(p_image_url,''), link_url = p_link_url, ends_at = p_ends_at,
      active = coalesce(p_active, true), max_impressions = p_max_impressions
    where id = p_id;
  end if;
end $$;

create or replace function public.admin_delete_ad(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  delete from public.ads where id = p_id;
end $$;

-- =====================  PERMISSIONS  =====================
revoke all on function
  public.admin_users(text, int), public.admin_ban(uuid, int, text), public.admin_unban(uuid), public.admin_delete_user(uuid),
  public.admin_content(text, text, int), public.admin_daily(int), public.admin_set_setting(text, jsonb),
  public.admin_announcements(),
  public.admin_save_announcement(bigint, text, text, text, text, text, text, timestamptz, boolean),
  public.admin_delete_announcement(bigint), public.admin_ads(),
  public.admin_save_ad(bigint, text, text, text, text, text, timestamptz, boolean, bigint), public.admin_delete_ad(bigint)
from public;
grant execute on function
  public.admin_users(text, int), public.admin_ban(uuid, int, text), public.admin_unban(uuid), public.admin_delete_user(uuid),
  public.admin_content(text, text, int), public.admin_daily(int), public.admin_set_setting(text, jsonb),
  public.admin_announcements(),
  public.admin_save_announcement(bigint, text, text, text, text, text, text, timestamptz, boolean),
  public.admin_delete_announcement(bigint), public.admin_ads(),
  public.admin_save_ad(bigint, text, text, text, text, text, timestamptz, boolean, bigint), public.admin_delete_ad(bigint)
to authenticated;

commit;
