-- Rûpel: where do visitors and new members come from (e.g. ?utm_source=meta on an ad link).
-- Privacy-friendly: only a short word (meta, tiktok, ...), no IP, no personal data.
-- Run once in Supabase -> SQL Editor. Safe to run twice. Undo: utm_source_undo.sql
begin;

-- 1) daily visits per source
create table if not exists public.page_visit_sources (
  day date not null,
  source text not null,
  views int not null default 0,
  uniques int not null default 0,
  primary key (day, source)
);
alter table public.page_visit_sources enable row level security;
revoke all on public.page_visit_sources from anon, authenticated;

create or replace function public.track_source_visit(p_source text, p_unique boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare v_src text := lower(coalesce(p_source, ''));
begin
  if v_src !~ '^[a-z0-9_-]{1,24}$' then return; end if;
  insert into public.page_visit_sources (day, source, views, uniques)
  values ((now() at time zone 'Asia/Baghdad')::date, v_src, 1, case when p_unique then 1 else 0 end)
  on conflict (day, source) do update
    set views = public.page_visit_sources.views + 1,
        uniques = public.page_visit_sources.uniques + case when p_unique then 1 else 0 end;
end $$;
revoke all on function public.track_source_visit(text, boolean) from public;
grant execute on function public.track_source_visit(text, boolean) to anon, authenticated;

-- 2) the source of each new account (first source the person came from)
alter table public.user_consents add column if not exists signup_source text;
alter table public.user_consents add column if not exists created_at timestamptz not null default now();

create or replace function public.record_signup_consent()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  s text := lower(coalesce(m->>'signup_source', ''));
begin
  begin
    insert into public.user_consents (user_id, terms_version, terms_accepted_at, digest_optin, digest_changed_at, signup_source)
    values (
      new.id,
      nullif(m->>'terms_version', ''),
      case when coalesce(m->>'terms_accepted','') = 'true' then now() end,
      coalesce(m->>'digest_optin','') = 'true',
      case when coalesce(m->>'digest_optin','') = 'true' then now() end,
      case when s ~ '^[a-z0-9_-]{1,24}$' then s end
    )
    on conflict (user_id) do nothing;
  exception when others then
    null;
  end;
  return new;
end $$;

commit;
