-- Undo: removes the profile song column (profile songs chosen so far are lost; nothing else is affected).
alter table public.profiles drop column if exists profile_song;
