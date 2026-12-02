begin;
drop function if exists public.admin_founder_id();
create or replace function public.admin_set_founder(p_user uuid, p_value boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if coalesce(p_value, false) then
    update public.profiles set founder = true, verified = true, no_tier = true where id::text = p_user::text;
  else
    update public.profiles set founder = false where id::text = p_user::text;
  end if;
end $$;
revoke all on function public.admin_set_founder(uuid, boolean) from public;
grant execute on function public.admin_set_founder(uuid, boolean) to authenticated;
drop table if exists public.founder_config;
commit;
