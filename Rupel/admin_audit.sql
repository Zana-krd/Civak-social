-- Rûpel: admin action log ("سجل الإجراءات"): who did what in the admin panel and when. Only admins can read or write it.
-- Safe to run more than once. Run it in the Supabase SQL Editor. Undo: see the end of this file.
begin;

create table if not exists public.admin_audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  admin_id uuid,
  admin_name text not null default '',
  action text not null,
  target text not null default '',
  details text not null default ''
);
create index if not exists admin_audit_at_idx on public.admin_audit (at desc);
alter table public.admin_audit enable row level security;   -- no policies: only the functions below touch it

create or replace function public.admin_log(p_action text, p_target text default '', p_details text default '')
returns void language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  select coalesce(username::text, '') into nm from public.profiles where id::text = auth.uid()::text;
  insert into public.admin_audit (admin_id, admin_name, action, target, details)
  values (auth.uid(), coalesce(nm, ''), left(coalesce(p_action, ''), 60), left(coalesce(p_target, ''), 200), left(coalesce(p_details, ''), 500));
end $$;
revoke all on function public.admin_log(text, text, text) from public, anon;
grant execute on function public.admin_log(text, text, text) to authenticated;

create or replace function public.admin_audit_list(p_limit int default 200)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(to_jsonb(a) order by a.at desc) from (select * from public.admin_audit order by at desc limit greatest(1, least(p_limit, 500))) a), '[]'::jsonb);
end $$;
revoke all on function public.admin_audit_list(int) from public, anon;
grant execute on function public.admin_audit_list(int) to authenticated;

commit;

-- UNDO:
-- drop function if exists public.admin_audit_list(int);
-- drop function if exists public.admin_log(text, text, text);
-- drop table if exists public.admin_audit;
