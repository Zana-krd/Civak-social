-- Rûpel: the admin Users tab also shows accounts that their owners deactivated or asked to delete (adds two fields to admin_users2).
-- Needs admin_users_v2.sql first. Safe to run more than once. Undo: run admin_users_v2.sql again (it recreates the old version).
begin;

create or replace function public.admin_users2(p_query text default '', p_limit int default 200)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(u) || jsonb_build_object(
      'confirmed', public.is_email_verified(u.id),
      'is_bot', exists (select 1 from public.bots b where b.account_id = u.id),
      'deactivated_until', (select s.deactivated_until from public.account_state s where s.user_id = u.id and s.deactivated_until is not null and s.deactivated_until > now()),
      'delete_after', (select s.delete_after from public.account_state s where s.user_id = u.id and s.delete_after is not null),
      'clients', coalesce((select jsonb_agg(jsonb_build_object('platform', c.platform, 'os', c.os, 'device', c.device, 'browser', c.browser, 'pwa', c.pwa, 'lang', c.lang, 'last', c.last_seen_at) order by c.last_seen_at desc)
                           from public.user_clients c where c.user_id = u.id), '[]'::jsonb),
      'push', coalesce((select jsonb_agg(distinct case when s.endpoint like '%web.push.apple.com%' then 'apple'
                                                       when s.endpoint like '%fcm.googleapis.com%' then 'fcm'
                                                       when s.endpoint like '%mozilla%' then 'mozilla'
                                                       else 'other' end)
                        from public.push_subscriptions s where s.user_id = u.id), '[]'::jsonb)
    ) order by u.created_at desc)
    from public.admin_users(p_query, p_limit) u
  ), '[]'::jsonb);
end $$;
revoke all on function public.admin_users2(text, int) from public, anon;
grant execute on function public.admin_users2(text, int) to authenticated;

commit;
