-- Lets the admin return an accepted person to the waiting list. Undo: waitlist_manage_undo.sql
begin;
create or replace function public.admin_waitlist_unaccept(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.signup_waitlist w set status = 'waiting', accepted_at = null, batch = null where w.id = p_id;
end $$;
revoke all on function public.admin_waitlist_unaccept(uuid) from public;
grant execute on function public.admin_waitlist_unaccept(uuid) to authenticated;
commit;
