-- Removes the username-change feature (names already changed stay changed).
drop function if exists public.change_username(text);
drop function if exists public.username_next_change();
drop table if exists public.username_history;
alter table public.profiles drop column if exists username_changed_at;
