-- Communities: curated spaces (cities, diaspora, topics). Each community is a hashtag (#slug): members join it, a post
-- written "in" a community carries that hashtag, and the community page is the existing hashtag search.
-- Admins manage the list in Admin > Settings. Run once in Supabase -> SQL Editor. Undo: communities_undo.sql
begin;

create table if not exists public.communities (
  slug text primary key check (slug ~ '^[a-z0-9_]{2,30}$'),
  name_ku text not null,
  name_so text not null,
  emoji text not null default '💬',
  kind text not null default 'topic' check (kind in ('city', 'abroad', 'topic')),
  sort int not null default 100,
  created_at timestamptz not null default now()
);
create table if not exists public.community_members (
  slug text not null references public.communities (slug) on delete cascade,
  user_id uuid not null,
  joined_at timestamptz not null default now(),
  primary key (slug, user_id)
);
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
revoke all on public.communities from anon, authenticated;
revoke all on public.community_members from anon, authenticated;

insert into public.communities (slug, name_ku, name_so, emoji, kind, sort) values
  ('hewler',    'Hewlêr',     'هەولێر',     '🏔️', 'city', 10),
  ('silemani',  'Silêmanî',   'سلێمانی',    '🌄', 'city', 20),
  ('duhok',     'Duhok',      'دهۆک',       '⛰️', 'city', 30),
  ('amed',      'Amed',       'ئامەد',      '🏛️', 'city', 40),
  ('almanya',   'Almanya',    'ئەڵمانیا',   '🇩🇪', 'city', 50),
  ('swed',      'Swêd',       'سوید',       '🇸🇪', 'city', 60),
  ('awistirya', 'Awistirya',  'نەمسا',      '🇦🇹', 'city', 70),
  ('helbest',   'Helbest',    'هەڵبەست',    '✍️', 'topic', 110),
  ('muzik',     'Muzîk',      'میوزیک',     '🎵', 'topic', 120),
  ('cirok',     'Çîrok',      'چیرۆک',      '📖', 'topic', 130),
  ('xwarin',    'Xwarin',     'خواردن',     '🍲', 'topic', 140),
  ('ziman',     'Ziman',      'زمان',       '🗣️', 'topic', 150),
  ('werzis',    'Werzîş',     'وەرزش',      '⚽', 'topic', 160),
  ('teknik',    'Teknîk',     'تەکنەلۆژیا', '💻', 'topic', 170)
on conflict (slug) do nothing;

create or replace function public.communities_list()
returns table (slug text, name_ku text, name_so text, emoji text, kind text, members bigint, joined boolean)
language sql stable security definer set search_path = public as $$
  select c.slug, c.name_ku, c.name_so, c.emoji, c.kind,
         (select count(*) from public.community_members m where m.slug = c.slug),
         coalesce(auth.uid() is not null and exists (select 1 from public.community_members m where m.slug = c.slug and m.user_id = auth.uid()), false)
  from public.communities c order by c.sort, c.created_at
$$;

create or replace function public.community_join(p_slug text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  insert into public.community_members (slug, user_id) select c.slug, auth.uid() from public.communities c where c.slug = p_slug
    on conflict do nothing;
end $$;

create or replace function public.community_leave(p_slug text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.community_members where slug = p_slug and user_id = auth.uid();
end $$;

create or replace function public.admin_community_save(p_slug text, p_ku text, p_so text, p_emoji text, p_kind text, p_sort int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  insert into public.communities (slug, name_ku, name_so, emoji, kind, sort)
  values (lower(btrim(p_slug)), btrim(p_ku), btrim(p_so), coalesce(nullif(btrim(p_emoji), ''), '💬'),
          case when p_kind = 'city' then 'city' else 'topic' end, coalesce(p_sort, 100))
  on conflict (slug) do update set name_ku = excluded.name_ku, name_so = excluded.name_so, emoji = excluded.emoji,
    kind = excluded.kind, sort = excluded.sort;
end $$;

create or replace function public.admin_community_delete(p_slug text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  delete from public.communities where slug = p_slug;
end $$;

revoke all on function public.communities_list() from public;
revoke all on function public.community_join(text) from public;
revoke all on function public.community_leave(text) from public;
revoke all on function public.admin_community_save(text, text, text, text, text, int) from public;
revoke all on function public.admin_community_delete(text) from public;
grant execute on function public.communities_list() to anon, authenticated;
grant execute on function public.community_join(text) to authenticated;
grant execute on function public.community_leave(text) to authenticated;
grant execute on function public.admin_community_save(text, text, text, text, text, int) to authenticated;
grant execute on function public.admin_community_delete(text) to authenticated;

commit;
