-- Voice posts: short voice messages (max 30 seconds) stored in their own public bucket "voice".
-- Rules enforced here, in the database: only signed-in members, only inside their own folder, max ~700 KB per file,
-- only audio types, accounts must be at least 3 days old (admins exempt), at most 5 voice messages per member per day.
-- Run once in Supabase -> SQL Editor. Undo: voice_posts_undo.sql
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice', 'voice', true, 700000, array['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/x-m4a'])
on conflict (id) do update
  set public = true, file_size_limit = 700000, allowed_mime_types = excluded.allowed_mime_types;

-- counts a member's voice uploads of the last 24h. SECURITY DEFINER because members cannot read storage.objects themselves
-- (a plain subquery inside the policy would always see 0 rows and the daily limit would never trigger).
create or replace function public.voice_uploads_today(p_uid uuid)
returns int language sql stable security definer set search_path = public, storage as $$
  select count(*)::int from storage.objects o
  where o.bucket_id = 'voice' and (storage.foldername(o.name))[1] = p_uid::text and o.created_at > now() - interval '1 day'
$$;
revoke all on function public.voice_uploads_today(uuid) from public;
grant execute on function public.voice_uploads_today(uuid) to authenticated;

drop policy if exists "voice_insert_own" on storage.objects;
create policy "voice_insert_own" on storage.objects for insert to authenticated
with check (
  bucket_id = 'voice'
  and (storage.foldername(name))[1] = auth.uid()::text
  and (
    public.is_admin()
    or (
      coalesce((select p.created_at from public.profiles p where p.id::text = auth.uid()::text), 'epoch'::timestamptz) < now() - interval '3 days'
      and public.voice_uploads_today(auth.uid()) < 5
    )
  )
);

drop policy if exists "voice_delete_own" on storage.objects;
create policy "voice_delete_own" on storage.objects for delete to authenticated
using (bucket_id = 'voice' and (storage.foldername(name))[1] = auth.uid()::text);

commit;
