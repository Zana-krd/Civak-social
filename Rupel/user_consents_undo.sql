drop trigger if exists record_signup_consent_trg on auth.users;
drop function if exists public.record_signup_consent();
drop function if exists public.set_digest_optin(boolean);
drop table if exists public.user_consents;
