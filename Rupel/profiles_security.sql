-- Rupel: stop users from editing their own points / badge
-- Found: policy "Users can update own profile." lets a signed-in user change ANY column of their row,
--        including points and badge (the app itself never changes them).
-- This adds a guard trigger: a signed-in user cannot change points or badge.
-- Everything else (name, bio, avatar, cover, location ...) still works as before.
-- Run once in Supabase -> SQL Editor (click in the editor first so nothing is selected, then Run).
-- Undo: profiles_security_undo.sql
-- Note: points/badge can still be set by you in the dashboard / SQL editor (no signed-in user there).

begin;

create or replace function public.profiles_guard_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.points is distinct from old.points or new.badge is distinct from old.badge then
    raise exception 'points and badge cannot be changed from the app';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_update_trg on public.profiles;
create trigger profiles_guard_update_trg
  before update on public.profiles
  for each row execute function public.profiles_guard_update();

commit;

-- Check (read-only): should list the trigger
select tgname from pg_trigger where tgrelid = 'public.profiles'::regclass and not tgisinternal;
