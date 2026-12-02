-- Run ONCE with your own account id: Supabase > Authentication > Users > your account > "User UID".
-- Replace PUT-YOUR-USER-UID-HERE (keep the quotes), then Run. After that the founder button appears in the admin panel for that account only.
update public.founder_config set user_id = 'PUT-YOUR-USER-UID-HERE'::uuid where only_row;
select * from public.founder_config;
