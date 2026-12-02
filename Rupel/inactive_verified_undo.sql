begin;
drop function if exists public.admin_keep_verified(uuid);
drop function if exists public.admin_inactive_verified(int);
drop table if exists public.verified_reviews;
commit;
