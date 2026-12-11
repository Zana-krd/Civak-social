-- Rupel: allow the notification types 'reply' (someone replied to your comment) and 'comment_like' (someone liked your comment).
-- Safe to run more than once. Run it in the Supabase SQL Editor.
do $$
declare
  c record;
  t text;
  v text;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.notifications'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%type%'
  loop
    execute format('alter table public.notifications drop constraint %I', c.conname);
    raise notice 'dropped check constraint %', c.conname;
  end loop;

  select udt_name into t from information_schema.columns
  where table_schema = 'public' and table_name = 'notifications' and column_name = 'type';
  if t is not null and t not in ('text', 'varchar', 'bpchar') then
    foreach v in array array['reply', 'comment_like'] loop
      execute format('alter type public.%I add value if not exists %L', t, v);
      raise notice 'added enum value % to %', v, t;
    end loop;
  end if;
end $$;
