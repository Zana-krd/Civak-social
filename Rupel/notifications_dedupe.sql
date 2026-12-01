-- Rupel: stop duplicate notifications (same like / repost / follow listed twice).
-- Run once in Supabase -> SQL Editor. Safe to run more than once.
-- Comments are NOT touched: every comment is its own event.

-- Step 1 (read only): how many duplicates exist now?
select type, count(*) - count(distinct (recipient_id, actor_id, coalesce(post_id, 0))) as duplicates
from public.notifications
where type <> 'comment'
group by type;

-- Step 2: delete the duplicates, keep the newest row of each event.
delete from public.notifications n
using (
  select id,
         row_number() over (
           partition by recipient_id, actor_id, type, coalesce(post_id, 0)
           order by created_at desc, id desc
         ) as rn
  from public.notifications
  where type <> 'comment'
) d
where n.id = d.id and d.rn > 1;

-- Step 3: the database itself now refuses a second copy of the same event.
create unique index if not exists notifications_one_per_event
  on public.notifications (recipient_id, actor_id, type, coalesce(post_id, 0))
  where type <> 'comment';
