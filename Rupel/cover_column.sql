-- Rûpel: profile cover image (run once in Supabase -> SQL Editor)
alter table public.profiles add column if not exists cover_url text;
