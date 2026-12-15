-- Undo utm_source.sql: restores the previous signup trigger function, then removes the source tracking.
begin;
create or replace function public.record_signup_consent()
returns trigger language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  begin
    insert into public.user_consents (user_id, terms_version, terms_accepted_at, digest_optin, digest_changed_at)
    values (
      new.id,
      nullif(m->>'terms_version', ''),
      case when coalesce(m->>'terms_accepted','') = 'true' then now() end,
      coalesce(m->>'digest_optin','') = 'true',
      case when coalesce(m->>'digest_optin','') = 'true' then now() end
    )
    on conflict (user_id) do nothing;
  exception when others then
    null;
  end;
  return new;
end $$;
drop function if exists public.track_source_visit(text, boolean);
drop table if exists public.page_visit_sources;
alter table public.user_consents drop column if exists signup_source;
alter table public.user_consents drop column if exists created_at;
commit;
