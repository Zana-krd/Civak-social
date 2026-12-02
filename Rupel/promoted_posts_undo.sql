begin;
drop function if exists public.admin_stop_promotion(bigint);
drop function if exists public.admin_promote_post(text, int);
drop function if exists public.admin_promotions();
drop function if exists public.promo_view(bigint);
drop function if exists public.active_promotions();
drop table if exists public.promoted_posts;
commit;
