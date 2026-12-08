begin;
drop function if exists public.communities_list();
drop function if exists public.community_join(text);
drop function if exists public.community_leave(text);
drop function if exists public.admin_community_save(text, text, text, text, text, int);
drop function if exists public.admin_community_delete(text);
drop table if exists public.community_members;
drop table if exists public.communities;
commit;
