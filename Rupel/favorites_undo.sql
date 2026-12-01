-- Rûpel: remove the favorites table again (only if you want to undo favorites.sql).
-- This deletes all saved favorites.
drop table if exists public.favorite_accounts;
