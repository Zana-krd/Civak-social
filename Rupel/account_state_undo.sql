-- Undo for account_state.sql (does not bring back accounts that were already purged).
do $$ begin
  perform cron.unschedule('rupel-purge-accounts');
exception when others then null; end $$;
drop policy if exists hide_deactivated on public.posts;
drop policy if exists hide_deactivated on public.comments;
drop policy if exists hide_deactivated on public.profiles;
drop function if exists public.purge_expired_accounts();
drop function if exists public._purge_user(uuid);
drop function if exists public.reactivate_me();
drop function if exists public.request_delete_me();
drop function if exists public.deactivate_me(timestamptz);
drop function if exists public.hidden_accounts();
drop function if exists public.is_deactivated(uuid);
drop table if exists public.account_state;
