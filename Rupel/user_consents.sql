-- Rûpel: record of what each member agreed to at signup (terms/privacy/age) and the optional weekly e-mail digest.
-- Run once in Supabase -> SQL Editor. Safe to run twice. Undo: user_consents_undo.sql
begin;

create table if not exists public.user_consents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  terms_version text,
  terms_accepted_at timestamptz,
  digest_optin boolean not null default false,   -- weekly e-mail digest: only true when the member said yes
  digest_changed_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.user_consents enable row level security;
revoke all on public.user_consents from anon, authenticated;
grant select on public.user_consents to authenticated;
drop policy if exists user_consents_select_own on public.user_consents;
create policy user_consents_select_own on public.user_consents for select to authenticated using (user_id = auth.uid());
-- no insert/update policy: members change the digest choice only through set_digest_optin()

-- Copy the consent the signup form sent (user metadata) into the table. Never blocks a signup.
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
drop trigger if exists record_signup_consent_trg on auth.users;
create trigger record_signup_consent_trg after insert on auth.users
  for each row execute function public.record_signup_consent();

-- Members switch the digest on/off themselves (settings page).
create or replace function public.set_digest_optin(p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  insert into public.user_consents (user_id, digest_optin, digest_changed_at)
  values (auth.uid(), coalesce(p_on, false), now())
  on conflict (user_id) do update
    set digest_optin = coalesce(p_on, false), digest_changed_at = now(), updated_at = now();
end $$;
revoke all on function public.set_digest_optin(boolean) from public;
grant execute on function public.set_digest_optin(boolean) to authenticated;

commit;
