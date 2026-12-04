-- Rûpel visit counter (privacy-friendly): daily totals per page, no IP, no personal data.
-- "uniques" = devices that opened the page that day (a flag in the browser decides; nothing is sent about the person).
-- Run once in Supabase -> SQL Editor. Undo: visit_stats_undo.sql
begin;

create table if not exists public.page_visits (
  day date not null,
  page text not null,
  views int not null default 0,
  uniques int not null default 0,
  primary key (day, page)
);
alter table public.page_visits enable row level security;
revoke all on public.page_visits from anon, authenticated;

create or replace function public.track_visit(p_page text, p_unique boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare v_page text := case when p_page in ('coming_soon','invite') then p_page else null end;
begin
  if v_page is null then return; end if;
  insert into public.page_visits (day, page, views, uniques)
  values ((now() at time zone 'Asia/Baghdad')::date, v_page, 1, case when p_unique then 1 else 0 end)
  on conflict (day, page) do update
    set views = public.page_visits.views + 1,
        uniques = public.page_visits.uniques + case when p_unique then 1 else 0 end;
end $$;
revoke all on function public.track_visit(text, boolean) from public;
grant execute on function public.track_visit(text, boolean) to anon, authenticated;

commit;
