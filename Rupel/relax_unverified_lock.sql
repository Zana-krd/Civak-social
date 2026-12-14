-- Rûpel: unconfirmed members may now LIKE and FOLLOW (so the welcome steps work). Posting, commenting, reposting, voting and reporting stay locked until the e-mail is confirmed.
-- Run once in Supabase -> SQL Editor. Safe to run twice. Undo: relax_unverified_lock_undo.sql
begin;
do $$
declare t text;
begin
  foreach t in array array['follows','post_likes','comment_likes'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists require_verified_email_trg on public.%I', t);
    end if;
  end loop;
end $$;
commit;
