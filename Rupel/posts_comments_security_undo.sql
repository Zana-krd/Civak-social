-- Undo of posts_comments_security.sql (puts the old, open policies back)
begin;

drop trigger if exists posts_guard_update_trg on public.posts;
drop function if exists public.posts_guard_update();

drop policy if exists "posts_insert_own" on public.posts;
drop policy if exists "posts_update_guarded" on public.posts;

create policy "Allow public insert" on public.posts for insert to public with check (true);
create policy "Allow public update" on public.posts for update to public using (true);

create policy "Allow authenticated insert comments"
  on public.comments for insert to authenticated with check (true);

commit;
