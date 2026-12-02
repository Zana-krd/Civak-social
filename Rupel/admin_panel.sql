-- Rupel: admin / moderation panel (phase 1: reports queue, delete content, stats).
-- Safe to run more than once. Run it in the Supabase SQL Editor. Undo: admin_panel_undo.sql
-- Nobody can read the admins table from the app; every admin function checks is_admin() itself.
begin;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;   -- no policies on purpose

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.admin_stats()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return json_build_object(
    'users',        (select count(*) from public.profiles),
    'users_7d',     (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'posts',        (select count(*) from public.posts),
    'posts_7d',     (select count(*) from public.posts where created_at > now() - interval '7 days'),
    'comments',     (select count(*) from public.comments),
    'reports_open', (select count(*) from public.reports where status in ('new','reviewing')),
    'reports_new',  (select count(*) from public.reports where status = 'new')
  );
end $$;

create or replace function public.admin_reports(p_status text default 'open', p_limit int default 100)
returns table (
  id bigint, target_type text, target_id text, reason text, details text, status text,
  created_at timestamptz, reporter text, target_user text, preview text, image_url text, report_count bigint
) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
  select r.id, r.target_type, r.target_id, r.reason, r.details, r.status, r.created_at,
         coalesce(rp.username::text, '?'), coalesce(tp.username::text, '?'),
         case r.target_type
           when 'post' then (select left(p.content_ku::text, 400) from public.posts p where p.id::text = r.target_id)
           when 'comment' then (select left(c.content::text, 400) from public.comments c where c.id::text = r.target_id)
         end,
         case when r.target_type = 'post' then (select p.image_url::text from public.posts p where p.id::text = r.target_id) end,
         (select count(*) from public.reports r2 where r2.target_type = r.target_type and r2.target_id = r.target_id)
  from public.reports r
  left join public.profiles rp on rp.id::text = r.reporter_id::text
  left join public.profiles tp on tp.id::text = r.target_user_id::text
  where case p_status
          when 'open' then r.status in ('new','reviewing')
          when 'all' then true
          else r.status = p_status
        end
  order by r.created_at desc
  limit greatest(1, least(p_limit, 300));
end $$;

-- change the status of a report (and of every other report on the same target)
create or replace function public.admin_set_report_status(p_id bigint, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare t text; i text;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_status not in ('new','reviewing','dismissed','actioned') then raise exception 'bad_status'; end if;
  select target_type, target_id into t, i from public.reports where id = p_id;
  if t is null then return; end if;
  update public.reports set status = p_status, reviewed_by = auth.uid(), reviewed_at = now()
   where target_type = t and target_id = i;
end $$;

-- delete a post (with its comments) or a comment, and close its reports as "actioned"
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

revoke all on function public.is_admin(), public.admin_stats(), public.admin_reports(text, int),
  public.admin_set_report_status(bigint, text), public.admin_delete_content(text, text) from public;
grant execute on function public.is_admin(), public.admin_stats(), public.admin_reports(text, int),
  public.admin_set_report_status(bigint, text), public.admin_delete_content(text, text) to authenticated;

commit;
