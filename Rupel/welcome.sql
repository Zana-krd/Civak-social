-- Rûpel welcome e-mail: remember that a new member already got it (so it is sent exactly once).
-- Run once in Supabase -> SQL Editor (after user_consents.sql). Safe to run twice.
alter table public.user_consents add column if not exists welcome_sent_at timestamptz;
