-- Undo of profiles_security.sql
begin;
drop trigger if exists profiles_guard_update_trg on public.profiles;
drop function if exists public.profiles_guard_update();
commit;
