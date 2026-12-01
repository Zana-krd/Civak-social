-- Rupel: make notifications arrive instantly (Supabase Realtime)
-- Run once in Supabase -> SQL Editor. Safe to run more than once.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- Read-only check: lists who may read notifications (RLS policies).
select policyname, cmd, roles, qual
from pg_policies
where schemaname = 'public' and tablename = 'notifications';
