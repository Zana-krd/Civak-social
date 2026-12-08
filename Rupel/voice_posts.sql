-- Voice posts: short voice messages (max 30 seconds) stored in their own public bucket "voice".
-- Rules enforced here, in the database: only signed-in members, only inside their own folder, max ~700 KB per file,
-- only audio types, accounts must be at least 3 days old (admins exempt), at most 5 voice messages per member per day.
-- Run once in Supabase -> SQL Editor. Undo: voice_posts_undo.sql
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice', 'voice', true, 700000, array['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/x-m4a'])
on conflict (id) do update
  set public = true, file_size_limit = 700000, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "voice_insert_own" on storage.objects;
create policy "voice_insert_own" on storage.objects for insert to authenticated
with check (
  bucket_id = 'voice'
  and (storage.foldername(name))[1] = auth.uid()::text
  and (
    public.is_admin()
    or (
      coalesce((select p.created_at from public.profiles p where p.id::text = auth.uid()::text), 'epoch'::timestamptz) < now() - interval '3 days'
      and (select count(*) from storage.objects o
           where o.bucket_id = 'voice' and (storage.foldername(o.name))[1] = auth.uid()::text
             and o.created_at > now() - interval '1 day') < 5
    )
  )
);

drop policy if exists "voice_delete_own" on storage.objects;
create policy "voice_delete_own" on storage.objects for delete to authenticated
using (bucket_id = 'voice' and (storage.foldername(name))[1] = auth.uid()::text);

commit;
