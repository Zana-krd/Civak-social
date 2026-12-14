-- Rûpel: optional reasons when a member asks to delete the account. ANONYMOUS: only the reasons, an optional short text,
-- the account age in hours and the platform (ios/android/desktop) are saved. No user id, no e-mail.
-- Run once in Supabase -> SQL Editor. Safe to run twice. Undo: delete_reasons_undo.sql
begin;

create table if not exists public.delete_reasons (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  reasons text[] not null default '{}',
  other text,
  account_age_hours integer,
  platform text
);
alter table public.delete_reasons enable row level security;   -- no policies: only the functions below touch it

create or replace function public.log_delete_reasons(p_reasons text[], p_other text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  allowed text[] := array['nothing','noone','unclear','email','privacy','mistake','break','tech','other'];
  r text[]; age integer; plat text;
begin
  if auth.uid() is null then return; end if;
  -- only right after the member asked for deletion (the request sets account_state.delete_after)
  if not exists (select 1 from public.account_state s where s.user_id = auth.uid() and s.delete_after is not null and s.updated_at > now() - interval '10 minutes') then return; end if;
  select coalesce(array_agg(distinct x), '{}') into r from unnest(coalesce(p_reasons, '{}')) x where x = any(allowed);
  if cardinality(r) = 0 and coalesce(btrim(p_other), '') = '' then return; end if;
  select (extract(epoch from (now() - u.created_at)) / 3600)::integer into age from auth.users u where u.id = auth.uid();
  select c.platform into plat from public.user_clients c where c.user_id = auth.uid() order by c.last_seen_at desc limit 1;
  insert into public.delete_reasons (reasons, other, account_age_hours, platform)
  values (r, nullif(left(btrim(coalesce(p_other, '')), 200), ''), age, plat);
end $$;
revoke all on function public.log_delete_reasons(text[], text) from public, anon;
grant execute on function public.log_delete_reasons(text[], text) to authenticated;

-- admin: counts per reason, how many left within 24 h of signing up, and the last 20 free-text answers
create or replace function public.admin_delete_reasons()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'total', (select count(*) from public.delete_reasons),
    'quick', (select count(*) from public.delete_reasons where account_age_hours < 24),
    'counts', coalesce((select jsonb_object_agg(k, n) from (select x as k, count(*) as n from public.delete_reasons d, unnest(d.reasons) x group by x) t), '{}'::jsonb),
    'others', coalesce((select jsonb_agg(jsonb_build_object('t', o.other, 'at', o.created_at, 'h', o.account_age_hours) order by o.created_at desc)
                        from (select * from public.delete_reasons where other is not null order by created_at desc limit 20) o), '[]'::jsonb)
  );
end $$;
revoke all on function public.admin_delete_reasons() from public, anon;
grant execute on function public.admin_delete_reasons() to authenticated;

commit;
