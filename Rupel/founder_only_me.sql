-- The founder tag can only be granted to ONE account, chosen by its id, and only from the admin panel.
-- Run once (after founder.sql). Undo: founder_only_me_undo.sql
-- Afterwards run set_founder_id.sql ONCE with your own User UID.
begin;

create table if not exists public.founder_config (
  only_row boolean primary key default true check (only_row),
  user_id uuid
);
alter table public.founder_config enable row level security;
revoke all on public.founder_config from anon, authenticated;
insert into public.founder_config (only_row, user_id) values (true, null) on conflict (only_row) do nothing;

-- which account may carry the founder tag (admin only; used by the panel to show the button for that account only)
create or replace function public.admin_founder_id()
returns uuid language plpgsql stable security definer set search_path = public as $$
declare v uuid;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  select user_id into v from public.founder_config where only_row;
  return v;
end $$;
revoke all on function public.admin_founder_id() from public;
grant execute on function public.admin_founder_id() to authenticated;

create or replace function public.admin_set_founder(p_user uuid, p_value boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  select user_id into v from public.founder_config where only_row;
  if v is null or p_user is distinct from v then raise exception 'not_founder_account'; end if;
  if coalesce(p_value, false) then
    update public.profiles set founder = true, verified = true, no_tier = true where id::text = p_user::text;
  else
    update public.profiles set founder = false where id::text = p_user::text;
  end if;
end $$;
revoke all on function public.admin_set_founder(uuid, boolean) from public;
grant execute on function public.admin_set_founder(uuid, boolean) to authenticated;

commit;
