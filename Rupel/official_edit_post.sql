-- Edit the text of a post written by an OFFICIAL account (admin only). Only the text changes: images, poll, place stay.
-- Undo: drop function public.admin_edit_official_post(bigint, text);
begin;

create or replace function public.admin_edit_official_post(p_post bigint, p_content text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if coalesce(trim(p_content), '') = '' then raise exception 'empty'; end if;
  if not exists (
    select 1 from public.posts po join public.profiles pr on pr.id::text = po.user_id::text
    where po.id = p_post and coalesce(pr.official, false)
  ) then raise exception 'not_official_post'; end if;
  update public.posts set content_ku = left(trim(p_content), 2000) where id = p_post;
end $$;
revoke all on function public.admin_edit_official_post(bigint, text) from public;
grant execute on function public.admin_edit_official_post(bigint, text) to authenticated;

commit;
