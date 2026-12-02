-- Founder tag for ONE account (run in the Supabase SQL Editor; there is deliberately no button for it in the admin panel).
-- Change 'zana' to the username of the founder account. Gives the founder tag + golden seal and hides the level pill.
update public.profiles
   set founder = true, verified = true, no_tier = true
 where lower(username::text) = lower('zana');
select username, founder, verified, no_tier from public.profiles where lower(username::text) = lower('zana');
