-- Moderation notices: tell users when their post/comment was removed or reported.
-- Run once in the Supabase SQL Editor. Undo: mod_notices_undo.sql
begin;

create table if not exists public.mod_notices (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  kind text not null check (kind in ('post_removed','comment_removed','reported_post','reported_comment','reported_account')),
  reason text,
  preview text,
  ref text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists mod_notices_user_idx on public.mod_notices (user_id, created_at desc);
alter table public.mod_notices enable row level security;

drop policy if exists "mod_notices_select_own" on public.mod_notices;
create policy "mod_notices_select_own" on public.mod_notices for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "mod_notices_update_own" on public.mod_notices;
create policy "mod_notices_update_own" on public.mod_notices for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.mod_notices from anon, authenticated;
grant select on public.mod_notices to authenticated;
grant update (is_read) on public.mod_notices to authenticated;   -- users can only mark as read; rows are created by the functions below

-- 1) the owner is told when someone reports their post / comment / account (reporter stays anonymous; once per target per 24h)
create or replace function public._notify_reported()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_kind text; v_pv text; v_ref text;
begin
  if new.target_user_id is null or new.target_user_id::text = new.reporter_id::text then return new; end if;
  if exists (select 1 from public.admins where user_id::text = new.target_user_id::text) then return new; end if;
  v_kind := 'reported_' || new.target_type;
  v_ref := new.target_type || ':' || new.target_id;
  if exists (select 1 from public.mod_notices m where m.user_id::text = new.target_user_id::text and m.ref = v_ref
             and m.kind = v_kind and m.created_at > now() - interval '24 hours') then return new; end if;
  if new.target_type = 'post' then
    select left(p.content_ku::text, 120) into v_pv from public.posts p where p.id::text = new.target_id;
  elsif new.target_type = 'comment' then
    select left(c.content::text, 120) into v_pv from public.comments c where c.id::text = new.target_id;
  end if;
  insert into public.mod_notices (user_id, kind, reason, preview, ref)
  values (new.target_user_id, v_kind, new.reason, v_pv, v_ref);
  return new;
end $$;

drop trigger if exists reports_notify_owner on public.reports;
create trigger reports_notify_owner after insert on public.reports
  for each row execute function public._notify_reported();

-- 2) the owner is told when an admin removes their post / comment (with an optional reason written by the admin)
drop function if exists public.admin_delete_content(text, text);
create or replace function public.admin_delete_content(p_type text, p_id text, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare owner uuid; pv text;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_type = 'post' then
    select p.user_id, left(p.content_ku::text, 120) into owner, pv from public.posts p where p.id::text = p_id;
    delete from public.comments where post_id::text = p_id;
    delete from public.posts where id::text = p_id;
  elsif p_type = 'comment' then
    select c.user_id, left(c.content::text, 120) into owner, pv from public.comments c where c.id::text = p_id;
    delete from public.comments where id::text = p_id;
  else
    raise exception 'bad_type';
  end if;
  if owner is not null then
    insert into public.mod_notices (user_id, kind, reason, preview, ref)
    values (owner, p_type || '_removed', nullif(trim(coalesce(p_reason, '')), ''), pv, p_type || ':' || p_id);
  end if;
  update public.reports set status = 'actioned', reviewed_by = auth.uid(), reviewed_at = now()
   where target_type = p_type and target_id = p_id;
end $$;

revoke all on function public.admin_delete_content(text, text, text) from public;
grant execute on function public.admin_delete_content(text, text, text) to authenticated;

commit;
