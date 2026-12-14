-- Rûpel: admin "Users" tab v2 — which system/browser each account uses (admin-only), plus richer user data.
-- Only coarse info is stored: platform (ios/android/desktop), OS name, browser name, PWA yes/no, language, last time. NO IP, NO fingerprint.
-- Safe to run more than once. Run it in the Supabase SQL Editor. Undo: see the end of this file.
begin;

create table if not exists public.user_clients (
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null,            -- ios | android | desktop | other
  os text not null default '',       -- e.g. "iOS 18", "Android 14", "Windows"
  device text not null default '',   -- iPhone | iPad | ''
  browser text not null default '',  -- Safari | Chrome | Edge | Firefox | Samsung | ...
  pwa boolean not null default false,
  lang text not null default '',
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (user_id, platform, device, browser, pwa)
);
alter table public.user_clients enable row level security;   -- no policies: only the functions below touch it

create or replace function public.log_client(p_platform text, p_os text, p_device text, p_browser text, p_pwa boolean, p_lang text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.user_clients (user_id, platform, os, device, browser, pwa, lang)
  values (auth.uid(), left(coalesce(p_platform,'other'),12), left(coalesce(p_os,''),30), left(coalesce(p_device,''),20), left(coalesce(p_browser,''),20), coalesce(p_pwa,false), left(coalesce(p_lang,''),5))
  on conflict (user_id, platform, device, browser, pwa) do update set os = excluded.os, lang = excluded.lang, last_seen_at = now();
end $$;
revoke all on function public.log_client(text,text,text,text,boolean,text) from public, anon;
grant execute on function public.log_client(text,text,text,text,boolean,text) to authenticated;

-- one call for the whole Users tab (admins only): the old admin_users() plus confirmation, bot flag, devices and push type
create or replace function public.admin_users2(p_query text default '', p_limit int default 200)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(u) || jsonb_build_object(
      'confirmed', public.is_email_verified(u.id),
      'is_bot', exists (select 1 from public.bots b where b.account_id = u.id),
      'clients', coalesce((select jsonb_agg(jsonb_build_object('platform', c.platform, 'os', c.os, 'device', c.device, 'browser', c.browser, 'pwa', c.pwa, 'lang', c.lang, 'last', c.last_seen_at) order by c.last_seen_at desc)
                           from public.user_clients c where c.user_id = u.id), '[]'::jsonb),
      'push', coalesce((select jsonb_agg(distinct case when s.endpoint like '%web.push.apple.com%' then 'apple'
                                                       when s.endpoint like '%fcm.googleapis.com%' then 'fcm'
                                                       when s.endpoint like '%mozilla%' then 'mozilla'
                                                       else 'other' end)
                        from public.push_subscriptions s where s.user_id = u.id), '[]'::jsonb)
    ) order by u.created_at desc)
    from public.admin_users(p_query, p_limit) u
  ), '[]'::jsonb);
end $$;
revoke all on function public.admin_users2(text, int) from public, anon;
grant execute on function public.admin_users2(text, int) to authenticated;

commit;

-- UNDO:
-- drop function if exists public.admin_users2(text, int);
-- drop function if exists public.log_client(text,text,text,text,boolean,text);
-- drop table if exists public.user_clients;
