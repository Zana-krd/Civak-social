-- Rupel: allow the notification type 'mention' (@username).
-- Safe to run more than once. Run it in the Supabase SQL Editor.
do $$
declare
  c record;
  t text;
begin
  -- 1) drop CHECK constraints that list the allowed notification types
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.notifications'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%type%'
  loop
    execute format('alter table public.notifications drop constraint %I', c.conname);
    raise notice 'dropped check constraint %', c.conname;
  end loop;

  -- 2) if "type" is an enum, add the new value
  select udt_name into t
  from information_schema.columns
  where table_schema = 'public' and table_name = 'notifications' and column_name = 'type';
  if t is not null and t not in ('text', 'varchar', 'bpchar') then
    execute format('alter type public.%I add value if not exists %L', t, 'mention');
    raise notice 'added enum value mention to %', t;
  end if;
end $$;
