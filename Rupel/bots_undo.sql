-- Undo bots.sql
begin;
drop function if exists public.bot_accounts();
drop table if exists public.bot_content;
drop table if exists public.bots;
commit;
