-- Undo of mod_notices.sql: removes the notices and puts back the old 2-argument admin_delete_content.
begin;
drop trigger if exists reports_notify_owner on public.reports;
drop function if exists public._notify_reported();
drop function if exists public.admin_delete_content(text, text, text);
create or replace function public.admin_delete_content(p_type text, p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_type = 'post' then
    delete from public.comments where post_id::text = p_id;
    delete from public.posts where id::text = p_id;
  elsif p_type = 'comment' then
    delete from public.comments where id::text = p_id;
  else
    raise exception 'bad_type';
  end if;
  update public.reports set status = 'actioned', reviewed_by = auth.uid(), reviewed_at = now()
   where target_type = p_type and target_id = p_id;
end $$;
revoke all on function public.admin_delete_content(text, text) from public;
grant execute on function public.admin_delete_content(text, text) to authenticated;
drop table if exists public.mod_notices;
commit;
