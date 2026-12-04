-- Rûpel bots: likes and welcome comments (declared 🤖 accounts, run by the server only).
-- Run once in Supabase -> SQL Editor (after bots.sql). Undo: bot_react_undo.sql
begin;

-- who was already welcomed (one welcome per member, ever)
create table if not exists public.bot_welcomes (
  user_id uuid primary key,
  bot_account_id uuid,
  post_id bigint,
  created_at timestamptz not null default now()
);
alter table public.bot_welcomes enable row level security;
revoke all on public.bot_welcomes from anon, authenticated;

-- a bot likes a post: same bookkeeping as toggle_like, but only ADDS a like (never removes), only for registered bots,
-- and only the server (service_role) may call it.
create or replace function public.bot_like(p_bot_account uuid, p_post bigint)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_owner uuid; ok boolean;
begin
  if not exists (select 1 from public.bots b where b.account_id::text = p_bot_account::text) then
    raise exception 'not_a_bot';
  end if;
  select user_id into v_owner from public.posts where id = p_post;
  if not found then raise exception 'post_not_found'; end if;
  insert into public.post_likes (post_id, user_id) values (p_post, p_bot_account) on conflict do nothing;
  get diagnostics ok = row_count;
  if not ok then return false; end if;   -- already liked: nothing changes
  perform set_config('rupel.likes_rpc', '1', true);
  update public.posts p
     set likes = coalesce(p.likes, 0) + 1,
         likes_count = coalesce(p.likes_count, 0) + 1
   where p.id = p_post;
  perform set_config('rupel.likes_rpc', '', true);
  if v_owner is not null and v_owner::text <> p_bot_account::text then
    insert into public.notifications (recipient_id, actor_id, type, post_id, message, is_read)
    values (v_owner, p_bot_account, 'like', p_post, '', false);
  end if;
  return true;
end $$;
revoke all on function public.bot_like(uuid, bigint) from public, anon, authenticated;
grant execute on function public.bot_like(uuid, bigint) to service_role;

commit;
