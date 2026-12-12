-- Undo verified_only.sql (back to the 3-day rule of email_grace.sql)
begin;
do $$
declare t text;
begin
  foreach t in array array['posts','comments','follows','post_likes','comment_likes','poll_votes','reports'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists require_verified_email_trg on public.%I', t);
    end if;
  end loop;
end $$;
drop function if exists public.require_verified_email();
drop function if exists public.admin_verify_counts();
drop function if exists public.purge_unverified(boolean);
drop function if exists public.unverified_expired();
create or replace function public.my_email_status()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'verified', coalesce((select c.email_verified_at is not null from public.user_consents c where c.user_id = auth.uid()), true),
    'deadline', (select u.created_at + interval '3 days' from auth.users u where u.id = auth.uid())
  );
$$;
commit;
