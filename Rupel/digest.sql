-- Rûpel weekly digest: remember when each member last got one (a safety net against double sends).
-- Run once in Supabase -> SQL Editor (after user_consents.sql). Safe to run twice. Undo: digest_undo.sql
alter table public.user_consents add column if not exists last_digest_at timestamptz;
