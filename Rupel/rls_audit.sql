-- Rupel: RLS audit (READ-ONLY, changes nothing)
-- Run once in Supabase -> SQL Editor (click in the editor first so nothing is selected, then Run).
-- Then send me screenshots of the whole result (scroll to capture all rows).
-- kind = table   -> shows whether Row Level Security is ON for each table (OFF = anyone can read/write)
-- kind = policy  -> every policy on public tables (who can select / insert / update / delete)
-- kind = storage -> policies on file storage (avatars, covers, post images)

select 'table' as kind, c.relname::text as tbl,
       case when c.relrowsecurity then 'RLS ON' else 'RLS OFF !!' end as name,
       null::text as cmd, null::text as roles, null::text as qual, null::text as with_check
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
union all
select 'policy', tablename::text, policyname::text, cmd::text, roles::text, qual::text, with_check::text
from pg_policies where schemaname = 'public'
union all
select 'storage', 'storage.objects', policyname::text, cmd::text, roles::text, qual::text, with_check::text
from pg_policies where schemaname = 'storage' and tablename = 'objects'
order by 2, 1, 3;
