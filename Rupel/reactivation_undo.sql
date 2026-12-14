drop function if exists public.reactivation_due(int, int);
alter table public.user_consents drop column if exists reactivation_sent_at;
alter table public.user_consents drop column if exists reactivation_optout;
