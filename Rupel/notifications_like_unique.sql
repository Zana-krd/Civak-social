-- One "like" notification per person per post: like -> unlike -> like again no longer notifies (or pushes) again.
-- Undo: drop index if exists public.notifications_like_once;
begin;

-- 1) remove repeats that already exist (keep the oldest of each person/post)
delete from public.notifications n
using public.notifications k
where n.type = 'like' and k.type = 'like'
  and n.actor_id = k.actor_id and n.recipient_id = k.recipient_id
  and n.post_id is not distinct from k.post_id
  and (n.created_at, n.id::text) > (k.created_at, k.id::text);

-- 2) from now on a repeat insert is refused (the app just ignores that error; no push is sent for it)
create unique index if not exists notifications_like_once
  on public.notifications (actor_id, recipient_id, post_id)
  where type = 'like';

commit;
