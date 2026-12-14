-- Undo delete_reasons.sql
drop function if exists public.admin_delete_reasons();
drop function if exists public.log_delete_reasons(text[], text);
drop table if exists public.delete_reasons;
