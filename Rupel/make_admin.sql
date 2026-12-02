-- Make YOUR account an admin. Replace the e-mail below with the e-mail you use to sign in to Rupel,
-- then run it once in the Supabase SQL Editor. (Run admin_panel.sql first.)
insert into public.admins (user_id)
select id from auth.users where lower(email) = lower('PUT_YOUR_EMAIL_HERE')
on conflict do nothing;

-- check: should return one row
select a.user_id, u.email from public.admins a join auth.users u on u.id = a.user_id;
