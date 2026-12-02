-- Makes the founder tag impossible to grant from the app: removes the admin function and allows at most ONE founder account.
-- Run once. Undo: founder_lock_undo.sql
begin;
drop function if exists public.admin_set_founder(uuid, boolean);
create unique index if not exists profiles_single_founder on public.profiles ((true)) where founder;
commit;
