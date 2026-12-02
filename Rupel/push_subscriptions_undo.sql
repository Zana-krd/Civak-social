-- Undo push_subscriptions.sql (deletes all stored device subscriptions).
drop table if exists public.push_subscriptions;
