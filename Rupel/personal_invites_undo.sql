begin;
drop function if exists public.my_invite_create();
drop function if exists public.my_invites();
drop index if exists public.signup_invites_created_by_idx;
-- the column is kept on purpose (harmless); uncomment to remove it:
-- alter table public.signup_invites drop column if exists created_by;
commit;
