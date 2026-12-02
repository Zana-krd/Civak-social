-- Promoted posts: the admin can boost real user posts into the feed (labelled "promoted").
begin;

create table if not exists public.promoted_posts (
  id bigint generated always as identity primary key,
  post_id text not null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  active boolean not null default true,
  impressions bigint not null default 0,
  created_at timestamptz not null default now()
);
alter table public.promoted_posts enable row level security;   -- no policies: accessed only through the functions below

create or replace function public.active_promotions()
returns table (id bigint, post_id text)
language sql stable security definer set search_path = public as $$
  select p.id, p.post_id from public.promoted_posts p
  where p.active and p.starts_at <= now() and p.ends_at > now()
  order by p.id desc limit 5;
$$;
grant execute on function public.active_promotions() to anon, authenticated;

create or replace function public.promo_view(p_id bigint)
returns void language sql security definer set search_path = public as $$
  update public.promoted_posts set impressions = impressions + 1 where id = p_id and active;
$$;
grant execute on function public.promo_view(bigint) to anon, authenticated;

create or replace function public.admin_promotions()
returns table (id bigint, post_id text, author_handle text, content text, ends_at timestamptz, active boolean, impressions bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
  select pp.id, pp.post_id, po.author_handle::text, left(po.content_ku::text, 200), pp.ends_at, pp.active, pp.impressions
  from public.promoted_posts pp
  left join public.posts po on po.id::text = pp.post_id
  order by pp.created_at desc limit 100;
end $$;

create or replace function public.admin_promote_post(p_post text, p_days int default 3)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if not exists (select 1 from public.posts where id::text = p_post) then raise exception 'post_not_found'; end if;
  insert into public.promoted_posts (post_id, ends_at)
  values (p_post, now() + make_interval(days => greatest(1, least(coalesce(p_days, 3), 60))));
end $$;

create or replace function public.admin_stop_promotion(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.promoted_posts set active = false where id = p_id;
end $$;

revoke all on function public.admin_promotions(), public.admin_promote_post(text, int), public.admin_stop_promotion(bigint) from public;
grant execute on function public.admin_promotions(), public.admin_promote_post(text, int), public.admin_stop_promotion(bigint) to authenticated;

commit;
