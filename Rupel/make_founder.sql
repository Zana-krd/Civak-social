-- Founder tag for ONE account, by id. Run in the Supabase SQL Editor.
-- 1) Copy your User UID: Supabase > Authentication > Users > your account > "User UID".
-- 2) Paste it instead of PUT-YOUR-USER-UID-HERE (keep the quotes), then Run.
-- Gives the founder tag + golden seal and hides the level pill. There is no button for this in the admin panel.
update public.profiles
   set founder = true, verified = true, no_tier = true
 where id::text = 'PUT-YOUR-USER-UID-HERE';
select id, username, founder, verified, no_tier from public.profiles where id::text = 'PUT-YOUR-USER-UID-HERE';
