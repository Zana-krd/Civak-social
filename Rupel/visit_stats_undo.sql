-- Undo visit_stats.sql
begin;
drop function if exists public.track_visit(text, boolean);
drop table if exists public.page_visits;
commit;
