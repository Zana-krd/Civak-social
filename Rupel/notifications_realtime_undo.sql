-- Undo: stop broadcasting notifications in realtime
alter publication supabase_realtime drop table public.notifications;
