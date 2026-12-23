-- Rûpel admin: who is close to the Çalak level (read-only). Run once in Supabase SQL Editor
-- (click inside the editor first so nothing is selected, then Run).
-- Undo: drop function public.admin_level_progress();
create or replace function public.admin_level_progress()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'username', p.username,
      'created_at', p.created_at,
      'orig_posts', coalesce(s.orig_posts, 0),
      'interactions', coalesce(s.interactions, 0)
    ) order by p.created_at desc)
    from public.profiles p
    left join public.profile_stats() s on s.user_id = p.id::text
    where not exists (select 1 from public.bots b where b.account_id = p.id)
  ), '[]'::jsonb);
end $$;

grant execute on function public.admin_level_progress() to authenticated;
