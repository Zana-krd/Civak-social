-- Fix: report notices also reach admin-owned accounts (only a self-report is skipped).
create or replace function public._notify_reported()
returns trigger language plpgsql security definer set search_path = public as $$
declare k text; pv text; ref text;
begin
  if new.target_user_id is null or new.target_user_id::text = new.reporter_id::text then return new; end if;
  k := 'reported_' || new.target_type;
  ref := new.target_type || ':' || new.target_id;
  if exists (select 1 from public.mod_notices m where m.user_id::text = new.target_user_id::text and m.ref = ref
             and m.kind = k and m.created_at > now() - interval '24 hours') then return new; end if;
  if new.target_type = 'post' then
    select left(p.content_ku::text, 120) into pv from public.posts p where p.id::text = new.target_id;
  elsif new.target_type = 'comment' then
    select left(c.content::text, 120) into pv from public.comments c where c.id::text = new.target_id;
  end if;
  insert into public.mod_notices (user_id, kind, reason, preview, ref)
  values (new.target_user_id, k, new.reason, pv, ref);
  return new;
end $$;
