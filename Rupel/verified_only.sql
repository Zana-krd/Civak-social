-- Rûpel: e-mail must be confirmed to write or react. Unconfirmed accounts can only read; after 7 days they are deleted.
-- Run once in Supabase -> SQL Editor (click in the editor first so nothing is selected, then Run). Safe to run twice.
-- BEFORE running, check this returns 0:   select count(*) from auth.users u where not exists (select 1 from public.user_consents c where c.user_id = u.id);
-- (if not 0, run email_grace.sql first). Undo: verified_only_undo.sql
begin;

-- who counts as verified: the member's own row in user_consents (set by the e-mail link). No row = not verified.
create or replace function public.is_email_verified(p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_consents c where c.user_id = p_uid and c.email_verified_at is not null);
$$;
revoke all on function public.is_email_verified(uuid) from public;
grant execute on function public.is_email_verified(uuid) to authenticated, service_role;

-- the app asks: am I verified, and when would an unverified account be deleted?
create or replace function public.my_email_status()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'verified', public.is_email_verified(auth.uid()),
    'deadline', (select u.created_at + interval '7 days' from auth.users u where u.id = auth.uid())
  );
$$;
revoke all on function public.my_email_status() from public;
grant execute on function public.my_email_status() to authenticated;

-- the database refuses writes from unverified members (service role / bots / SQL editor have no auth.uid(), so they pass)
create or replace function public.require_verified_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_email_verified(auth.uid()) then
    raise exception 'email_not_verified' using errcode = 'P0001';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['posts','comments','follows','post_likes','comment_likes','poll_votes','reports'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists require_verified_email_trg on public.%I', t);
      execute format('create trigger require_verified_email_trg before insert on public.%I for each row execute function public.require_verified_email()', t);
    end if;
  end loop;
end $$;

-- reminder: unverified after 5 days (2 days left), once
create or replace function public.email_verify_due()
returns table (user_id uuid, email text) language sql stable security definer set search_path = public as $$
  select u.id, u.email::text from auth.users u
  join public.user_consents c on c.user_id = u.id
  where c.email_verified_at is null and c.verify_reminded_at is null
    and u.email is not null and u.created_at < now() - interval '5 days';
$$;
revoke all on function public.email_verify_due() from public, anon, authenticated;
grant execute on function public.email_verify_due() to service_role;

-- accounts to delete: unverified for 7+ days, never posted/commented, not an admin, not a bot
create or replace function public.unverified_expired()
returns table (user_id uuid, email text, created_at timestamptz) language sql stable security definer set search_path = public as $$
  select u.id, u.email::text, u.created_at from auth.users u
  where u.created_at < now() - interval '7 days'
    and not public.is_email_verified(u.id)
    and not exists (select 1 from public.admins a where a.user_id = u.id)
    and not exists (select 1 from public.bots b where b.account_id = u.id)
    and not exists (select 1 from public.posts p where p.user_id = u.id)
    and not exists (select 1 from public.comments c where c.user_id = u.id);
$$;
revoke all on function public.unverified_expired() from public, anon, authenticated;
grant execute on function public.unverified_expired() to service_role;

create or replace function public.purge_unverified(p_dry boolean default true)
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  for r in select * from public.unverified_expired() loop
    if not p_dry then
      begin
        perform public._purge_user(r.user_id);
      exception when others then
        raise warning 'purge failed for %: %', r.user_id, sqlerrm;
        continue;
      end;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.purge_unverified(boolean) from public, anon, authenticated;
grant execute on function public.purge_unverified(boolean) to service_role;

-- admin: how many confirmed / unconfirmed
create or replace function public.admin_verify_counts()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return json_build_object(
    'verified',   (select count(*) from auth.users u where public.is_email_verified(u.id)),
    'unverified', (select count(*) from auth.users u where not public.is_email_verified(u.id)),
    'to_delete',  (select count(*) from public.unverified_expired())
  );
end $$;
revoke all on function public.admin_verify_counts() from public, anon;
grant execute on function public.admin_verify_counts() to authenticated;

commit;
