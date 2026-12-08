begin;
drop policy if exists "voice_insert_own" on storage.objects;
drop policy if exists "voice_delete_own" on storage.objects;
-- the bucket and its files are kept on purpose; to remove them use Storage in the dashboard.
commit;
