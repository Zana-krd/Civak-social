-- Personal invites: every member can create a few single-use invite codes of their own (used while signups are closed).
-- Reuses public.signup_invites (the real lock in signup_gate() already accepts any valid unused code).
-- Default limit: 3 codes per member. Change the number in my_invite_create() below if you want more.
-- Run once in Supabase -> SQL Editor. Undo: personal_invites_undo.sql
begin;

alter table public.signup_invites add column if not exists created_by uuid;
create index if not exists signup_invites_created_by_idx on public.signup_invites (created_by);

-- returns an existing unused code of mine, or creates a new one (max 3 in total), or 'limit'
create or replace function public.my_invite_create()
returns text language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_code text; v_count int;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select i.code into v_code from public.signup_invites i
    where i.created_by = v_uid and not i.revoked and i.used_by is null order by i.created_at limit 1;
  if v_code is not null then return v_code; end if;
  select count(*) into v_count from public.signup_invites i where i.created_by = v_uid and not i.revoked;
  if v_count >= 3 then return 'limit'; end if;
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.signup_invites (code, label, created_by) values (v_code, 'member', v_uid);
  return v_code;
end $$;

-- my own invites and who joined with them
create or replace function public.my_invites()
returns table (code text, created_at timestamptz, used_at timestamptz, used_name text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  return query select i.code, i.created_at, i.used_at, p.username::text
    from public.signup_invites i left join public.profiles p on p.id::text = i.used_by::text
    where i.created_by = auth.uid() and not i.revoked order by i.created_at;
end $$;

revoke all on function public.my_invite_create() from public;
revoke all on function public.my_invites() from public;
grant execute on function public.my_invite_create() to authenticated;
grant execute on function public.my_invites() to authenticated;

commit;
