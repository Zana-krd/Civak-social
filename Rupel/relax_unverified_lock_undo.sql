-- Undo relax_unverified_lock.sql: likes and follows need a confirmed e-mail again.
begin;
do $$
declare t text;
begin
  foreach t in array array['follows','post_likes','comment_likes'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists require_verified_email_trg on public.%I', t);
      execute format('create trigger require_verified_email_trg before insert on public.%I for each row execute function public.require_verified_email()', t);
    end if;
  end loop;
end $$;
commit;
