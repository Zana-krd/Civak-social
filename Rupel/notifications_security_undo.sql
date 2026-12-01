-- Undo of notifications_security.sql (puts back the old, open policies).
-- Note: the old INSERT policies are re-created in their simplest form (any signed-in user).
begin;

drop policy if exists "notifications_insert_as_actor" on public.notifications;

create policy "notifications_select_all"
  on public.notifications for select to public using (true);

create policy "Authenticated users can insert notifications"
  on public.notifications for insert to public
  with check (auth.role() = 'authenticated');

create policy "notifications_insert_authenticated"
  on public.notifications for insert to public
  with check (auth.role() = 'authenticated');

commit;
