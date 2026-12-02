-- Make sure signed-in users can send and read their own reports (row-level policies still apply).
grant select, insert on public.reports to authenticated;

-- Check: should list reports_insert_own and reports_select_own
select policyname, cmd from pg_policies where schemaname = 'public' and tablename = 'reports';
