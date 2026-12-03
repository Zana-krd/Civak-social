-- Rûpel: profile song (Deezer track id). Adds one empty, nullable column; nothing existing changes.
alter table public.profiles add column if not exists profile_song text;
