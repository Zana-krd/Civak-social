-- Rûpel: two new site switches (set from the admin overview): read-only mode and "pause all bots".
--   read_only   -> nobody except admins can publish posts or comments (reading, likes etc. keep working). Enforced by the database.
--   bots_paused -> the bot cron jobs do nothing while this is on.
-- Safe to run more than once. Run it in the Supabase SQL Editor. Undo: see the end of this file.
begin;

insert into public.site_settings (key, value) values ('read_only', 'false'::jsonb), ('bots_paused', 'false'::jsonb)
on conflict (key) do nothing;

create or replace function public.admin_set_setting(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_key not in ('maintenance', 'signups_open', 'read_only', 'bots_paused') then raise exception 'bad_key'; end if;
  insert into public.site_settings (key, value, updated_at) values (p_key, p_value, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;

create or replace function public.site_read_only()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (value)::text = 'true' from public.site_settings where key = 'read_only'), false);
$$;
grant execute on function public.site_read_only() to anon, authenticated;

-- restrictive policies are AND-ed with the existing ones, so they can only tighten
drop policy if exists rupel_readonly_posts on public.posts;
create policy rupel_readonly_posts on public.posts as restrictive for insert to authenticated
  with check (not public.site_read_only() or public.is_admin());
drop policy if exists rupel_readonly_comments on public.comments;
create policy rupel_readonly_comments on public.comments as restrictive for insert to authenticated
  with check (not public.site_read_only() or public.is_admin());

commit;

-- UNDO:
-- drop policy if exists rupel_readonly_posts on public.posts;
-- drop policy if exists rupel_readonly_comments on public.comments;
-- drop function if exists public.site_read_only();
-- (admin_set_setting keeps accepting the two extra keys; harmless)
