-- Undo is intentionally empty: allowing the extra type 'mention' is harmless.
-- (Existing 'mention' rows can be removed with: delete from public.notifications where type = 'mention';)
select 'nothing to undo' as note;
