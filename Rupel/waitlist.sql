-- Waitlist + individual invite links + real signup lock.
-- Uses the existing site setting "signups_open" (Admin > Settings). When it is false, only these can register:
--   1) someone whose e-mail was accepted from the waitlist (must register with that same e-mail)
--   2) someone holding a valid unused invite code (link rupel.app/join/CODE)
-- Undo: waitlist_undo.sql.   Run once in the Supabase SQL Editor. Does NOT close signups by itself.
begin;

create table if not exists public.signup_waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  lang text not null default 'ku' check (lang in ('ku','so')),
  status text not null default 'waiting' check (status in ('waiting','accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  batch text
);
create unique index if not exists signup_waitlist_email_key on public.signup_waitlist (lower(email));

create table if not exists public.signup_invites (
  code text primary key,
  label text not null default '',
  batch text,
  created_at timestamptz not null default now(),
  revoked boolean not null default false,
  used_by uuid,
  used_at timestamptz
);

alter table public.signup_waitlist enable row level security;
alter table public.signup_invites enable row level security;
revoke all on public.signup_waitlist from anon, authenticated;
revoke all on public.signup_invites from anon, authenticated;

-- ---------- public functions (visitors) ----------
create or replace function public.waitlist_join(p_email text, p_lang text)
returns text language plpgsql security definer set search_path = public as $$
declare v_email text := lower(trim(coalesce(p_email, '')));
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 200 then return 'bad_email'; end if;
  if exists (select 1 from public.signup_waitlist w where lower(w.email) = v_email) then return 'already'; end if;
  insert into public.signup_waitlist (email, lang) values (v_email, case when p_lang = 'so' then 'so' else 'ku' end);
  return 'ok';
end $$;
grant execute on function public.waitlist_join(text, text) to anon, authenticated;

create or replace function public.waitlist_status(p_email text)
returns text language plpgsql stable security definer set search_path = public as $$
declare v_status text;
begin
  select w.status into v_status from public.signup_waitlist w where lower(w.email) = lower(trim(coalesce(p_email, ''))) limit 1;
  return coalesce(v_status, 'none');
end $$;
grant execute on function public.waitlist_status(text) to anon, authenticated;

create or replace function public.invite_valid(p_code text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.signup_invites i where i.code = upper(trim(coalesce(p_code, ''))) and not i.revoked and i.used_by is null);
$$;
grant execute on function public.invite_valid(text) to anon, authenticated;

-- ---------- the real lock: runs before every new account is created ----------
create or replace function public.signup_gate()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_open boolean; v_code text;
begin
  select coalesce((select s.value = 'true'::jsonb from public.site_settings s where s.key = 'signups_open'), true) into v_open;
  if v_open then return new; end if;

  v_code := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite', '')));
  if v_code <> '' then
    update public.signup_invites i set used_by = new.id, used_at = now()
      where i.code = v_code and not i.revoked and i.used_by is null;
    if found then return new; end if;
  end if;

  if exists (select 1 from public.signup_waitlist w where lower(w.email) = lower(new.email) and w.status = 'accepted') then
    return new;
  end if;

  raise exception 'signup_closed';
end $$;

drop trigger if exists signup_gate_trg on auth.users;
create trigger signup_gate_trg before insert on auth.users
  for each row execute function public.signup_gate();

-- ---------- admin functions ----------
create or replace function public.admin_waitlist_list()
returns table (id uuid, email text, lang text, status text, created_at timestamptz, accepted_at timestamptz, batch text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query select w.id, w.email, w.lang, w.status, w.created_at, w.accepted_at, w.batch
    from public.signup_waitlist w order by w.created_at;
end $$;

create or replace function public.admin_waitlist_accept(p_ids uuid[], p_batch text)
returns table (email text, lang text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
    update public.signup_waitlist w set status = 'accepted', accepted_at = now(), batch = nullif(trim(coalesce(p_batch, '')), '')
      where w.id = any (p_ids) and w.status = 'waiting'
      returning w.email, w.lang;
end $$;

create or replace function public.admin_waitlist_delete(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  delete from public.signup_waitlist w where w.id = p_id;
end $$;

create or replace function public.admin_invite_create(p_label text, p_batch text)
returns text language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.signup_invites (code, label, batch) values (v_code, left(trim(coalesce(p_label, '')), 80), nullif(trim(coalesce(p_batch, '')), ''));
  return v_code;
end $$;

create or replace function public.admin_invite_list()
returns table (code text, label text, batch text, created_at timestamptz, revoked boolean, used_by uuid, used_at timestamptz, used_name text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query select i.code, i.label, i.batch, i.created_at, i.revoked, i.used_by, i.used_at, p.username::text
    from public.signup_invites i left join public.profiles p on p.id::text = i.used_by::text
    order by i.created_at desc;
end $$;

create or replace function public.admin_invite_revoke(p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.signup_invites i set revoked = true where i.code = upper(trim(p_code)) and i.used_by is null;
end $$;

revoke all on function public.admin_waitlist_list() from public;
revoke all on function public.admin_waitlist_accept(uuid[], text) from public;
revoke all on function public.admin_waitlist_delete(uuid) from public;
revoke all on function public.admin_invite_create(text, text) from public;
revoke all on function public.admin_invite_list() from public;
revoke all on function public.admin_invite_revoke(text) from public;
grant execute on function public.admin_waitlist_list() to authenticated;
grant execute on function public.admin_waitlist_accept(uuid[], text) to authenticated;
grant execute on function public.admin_waitlist_delete(uuid) to authenticated;
grant execute on function public.admin_invite_create(text, text) to authenticated;
grant execute on function public.admin_invite_list() to authenticated;
grant execute on function public.admin_invite_revoke(text) to authenticated;

commit;
