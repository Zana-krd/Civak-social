-- Undo admin_panel.sql
drop function if exists public.admin_delete_content(text, text);
drop function if exists public.admin_set_report_status(bigint, text);
drop function if exists public.admin_reports(text, int);
drop function if exists public.admin_stats();
drop function if exists public.is_admin();
drop table if exists public.admins;
