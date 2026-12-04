-- Undo bot_react.sql (removes the function and the welcome log; existing likes/comments stay)
begin;
drop function if exists public.bot_like(uuid, bigint);
drop table if exists public.bot_welcomes;
commit;
