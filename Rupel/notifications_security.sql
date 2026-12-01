-- Rupel: close the notifications privacy hole (RLS)
-- Found: policy "notifications_select_all" lets ANYONE read ALL notifications (using true),
--        and two INSERT policies let a signed-in user create a notification in someone else's name.
-- This script (one transaction, all or nothing):
--   1) removes the open read policy  -> only "Users view own notifications" remains (recipient only)
--   2) replaces both INSERT policies with one: you may only insert rows where actor_id = you
-- Kept as they are: "Users view own notifications", "Users update own notifications".
-- Run once in Supabase -> SQL Editor (click in the editor first so nothing is selected, then Run).
-- Undo: notifications_security_undo.sql

begin;

drop policy if exists "notifications_select_all" on public.notifications;
drop policy if exists "Authenticated users can insert notifications" on public.notifications;
drop policy if exists "notifications_insert_authenticated" on public.notifications;

create policy "notifications_insert_as_actor"
  on public.notifications
  for insert
  to authenticated
  with check (
    actor_id = (select auth.uid())
    and recipient_id is not null
    and recipient_id <> actor_id
  );

commit;

-- Check (read-only): you should now see exactly 3 rows
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'notifications'
order by cmd, policyname;
