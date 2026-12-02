-- New report reasons (hate, self_harm, illegal) + faster auto-hide for the severe ones.
-- Severe (3 distinct reporters): child_safety, violence, self_harm, illegal. Everything else: 6.
-- Run once in the Supabase SQL Editor. Undo: reports_reasons_undo.sql
begin;

do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.reports'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%reason%' and pg_get_constraintdef(oid) ilike '%child_safety%'
  loop
    execute format('alter table public.reports drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.reports add constraint reports_reason_check
  check (reason in ('abuse','hate','violence','inappropriate','child_safety','self_harm','spam','illegal','impersonation','other'));

create or replace function public.hidden_content()
returns table (target_type text, target_id text, since_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.target_type, r.target_id, min(r.created_at)
  from public.reports r
  left join public.profiles pr on pr.id::text = r.reporter_id::text
  where r.status in ('new','reviewing')
    and (pr.created_at is null or pr.created_at <= now() - interval '3 days')
  group by r.target_type, r.target_id
  having count(distinct r.reporter_id) filter (where r.reason in ('child_safety','violence','self_harm','illegal')) >= 3
      or count(distinct r.reporter_id) >= 6;
$$;

commit;

-- Check: should show the 10 allowed reasons
select pg_get_constraintdef(oid) from pg_constraint where conname = 'reports_reason_check';
