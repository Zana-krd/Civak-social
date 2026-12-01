-- Rupel: block / mute / report  (phase 1 of settings)
-- Run once in Supabase -> SQL Editor (click inside the editor first so nothing is selected, then Run).
-- Undo: blocks_mutes_reports_undo.sql
-- Nothing existing is edited: only new tables/functions/triggers and RESTRICTIVE policies
-- (restrictive policies are AND-ed with the existing ones, so they can only tighten).
begin;

-- ---------- BLOCKS ----------
create table if not exists public.blocks (
  blocker_id uuid not null default auth.uid(),
  blocked_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.blocks enable row level security;
drop policy if exists blocks_select_own on public.blocks;
drop policy if exists blocks_insert_own on public.blocks;
drop policy if exists blocks_delete_own on public.blocks;
create policy blocks_select_own on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy blocks_insert_own on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy blocks_delete_own on public.blocks for delete to authenticated using (blocker_id = auth.uid());

-- helper: has <owner> blocked the signed-in user?  (security definer so RLS on blocks does not hide it)
create or replace function public.is_blocked_by(p_owner uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks where blocker_id = p_owner and blocked_id = auth.uid());
$$;
-- helper: did the signed-in user block <other>?
create or replace function public.is_blocking(p_other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks where blocker_id = auth.uid() and blocked_id = p_other);
$$;
-- list of people related to me by a block: direction 'by_me' or 'blocked_me'
create or replace function public.my_block_relations()
returns table (user_id uuid, direction text) language sql stable security definer set search_path = public as $$
  select blocked_id, 'by_me' from public.blocks where blocker_id = auth.uid()
  union all
  select blocker_id, 'blocked_me' from public.blocks where blocked_id = auth.uid();
$$;

-- blocking removes any follow between the two people (both directions)
create or replace function public.blocks_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.follows
   where (follower_id::text = new.blocker_id::text and following_id::text = new.blocked_id::text)
      or (follower_id::text = new.blocked_id::text and following_id::text = new.blocker_id::text);
  return new;
end $$;
drop trigger if exists blocks_after_insert on public.blocks;
create trigger blocks_after_insert after insert on public.blocks
  for each row execute function public.blocks_after_insert();

-- enforcement (restrictive = can only tighten existing policies)
drop policy if exists rupel_block_comments on public.comments;
create policy rupel_block_comments on public.comments as restrictive for insert to authenticated
  with check (not exists (select 1 from public.posts p
    where p.id::text = post_id::text and p.user_id is not null
      and (public.is_blocked_by(p.user_id::uuid) or public.is_blocking(p.user_id::uuid))));

drop policy if exists rupel_block_follows on public.follows;
create policy rupel_block_follows on public.follows as restrictive for insert to authenticated
  with check (not (public.is_blocked_by(following_id::uuid) or public.is_blocking(following_id::uuid)));

-- likes are written by the security-definer function, so enforce with a trigger instead
create or replace function public.post_likes_block_check()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select user_id::uuid into owner from public.posts where id::text = new.post_id::text;
  if owner is not null and exists (
    select 1 from public.blocks
    where (blocker_id = owner and blocked_id = new.user_id::uuid)
       or (blocker_id = new.user_id::uuid and blocked_id = owner)) then
    raise exception 'Blocked';
  end if;
  return new;
end $$;
drop trigger if exists post_likes_block_check on public.post_likes;
create trigger post_likes_block_check before insert on public.post_likes
  for each row execute function public.post_likes_block_check();

-- ---------- MUTES ----------
create table if not exists public.mutes (
  muter_id uuid not null default auth.uid(),
  muted_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (muter_id, muted_id),
  check (muter_id <> muted_id)
);
alter table public.mutes enable row level security;
drop policy if exists mutes_select_own on public.mutes;
drop policy if exists mutes_insert_own on public.mutes;
drop policy if exists mutes_delete_own on public.mutes;
create policy mutes_select_own on public.mutes for select to authenticated using (muter_id = auth.uid());
create policy mutes_insert_own on public.mutes for insert to authenticated with check (muter_id = auth.uid());
create policy mutes_delete_own on public.mutes for delete to authenticated using (muter_id = auth.uid());

-- ---------- REPORTS ----------
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null default auth.uid(),
  target_type text not null check (target_type in ('post','comment','account')),
  target_id text not null,
  target_user_id uuid,
  reason text not null check (reason in ('abuse','spam','impersonation','inappropriate','child_safety','violence','other')),
  details text check (details is null or char_length(details) <= 500),
  status text not null default 'new' check (status in ('new','reviewing','dismissed','actioned')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);
alter table public.reports enable row level security;
drop policy if exists reports_insert_own on public.reports;
drop policy if exists reports_select_own on public.reports;
create policy reports_insert_own on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'new' and reviewed_by is null and reviewed_at is null);
create policy reports_select_own on public.reports for select to authenticated using (reporter_id = auth.uid());
-- (nobody else can read, update or delete reports from the app; you read them in the Supabase dashboard)

-- Content hidden for everybody: >= 3 distinct reporters for a severe reason (child_safety, violence)
-- or >= 6 distinct reporters for any reason. Reporters whose account is younger than 3 days do not count.
-- Dismissed reports do not count: set status = 'dismissed' on them to restore the content.
-- Accounts are never hidden; for an account over the threshold only its NEW posts (after since_at) are hidden.
create or replace function public.hidden_content()
returns table (target_type text, target_id text, since_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.target_type, r.target_id, min(r.created_at)
  from public.reports r
  left join public.profiles pr on pr.id::text = r.reporter_id::text
  where r.status in ('new','reviewing')
    and (pr.created_at is null or pr.created_at <= now() - interval '3 days')
  group by r.target_type, r.target_id
  having count(distinct r.reporter_id) filter (where r.reason in ('child_safety','violence')) >= 3
      or count(distinct r.reporter_id) >= 6;
$$;

revoke all on function public.is_blocked_by(uuid), public.is_blocking(uuid), public.my_block_relations() from public;
grant execute on function public.is_blocked_by(uuid), public.is_blocking(uuid), public.my_block_relations() to authenticated;
grant execute on function public.hidden_content() to anon, authenticated;

commit;
