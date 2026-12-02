-- Fix: report notices also reach admin-owned accounts (only a self-report is skipped).
create or replace function public._notify_reported()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_kind text; v_pv text; v_ref text;
begin
  if new.target_user_id is null or new.target_user_id::text = new.reporter_id::text then return new; end if;
  v_kind := 'reported_' || new.target_type;
  v_ref := new.target_type || ':' || new.target_id;
  if exists (select 1 from public.mod_notices m where m.user_id::text = new.target_user_id::text and m.ref = v_ref
             and m.kind = v_kind and m.created_at > now() - interval '24 hours') then return new; end if;
  if new.target_type = 'post' then
    select left(p.content_ku::text, 120) into v_pv from public.posts p where p.id::text = new.target_id;
  elsif new.target_type = 'comment' then
    select left(c.content::text, 120) into v_pv from public.comments c where c.id::text = new.target_id;
  end if;
  insert into public.mod_notices (user_id, kind, reason, preview, ref)
  values (new.target_user_id, v_kind, new.reason, v_pv, v_ref);
  return new;
end $$;
