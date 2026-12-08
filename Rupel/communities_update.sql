-- Update for communities_more.sql: remove Mexmur, Til Temir and city communities abroad; add Amude, more Bakur provinces, Politics; rename Edebiyat to Wêje.
-- Run once in Supabase -> SQL Editor (after communities_more.sql). Safe to re-run.
begin;
delete from public.communities where slug in ('mexmur','tiltemir','berlin','hamburg','koln','munih','frankfurt','stockholm','london','paris','wien','edebiyat');
insert into public.communities (slug, name_ku, name_so, emoji, kind, sort) values
  ('elih', 'Êlih', 'ئێلح', '🏘️', 'city', 42),
  ('sert', 'Sêrt', 'سێرت', '🏘️', 'city', 43),
  ('mus', 'Mûş', 'مووش', '🌄', 'city', 44),
  ('cewlig', 'Çewlîg', 'چەولێگ', '🏘️', 'city', 45),
  ('agiri', 'Agirî', 'ئاگری', '🏔️', 'city', 46),
  ('qers', 'Qers', 'قارس', '🏘️', 'city', 47),
  ('idir', 'Îdir', 'ئێدر', '🏘️', 'city', 48),
  ('erzirom', 'Erzirom', 'ئەرزرۆم', '🏔️', 'city', 49),
  ('erzingan', 'Erzîngan', 'ئەرزنجان', '🏘️', 'city', 50),
  ('sewas', 'Sêwas', 'سیواس', '🏘️', 'city', 51),
  ('meleti', 'Meletî', 'مەلاتیە', '🏘️', 'city', 52),
  ('erdexan', 'Erdexan', 'ئەردەهان', '🏘️', 'city', 53),
  ('amude', 'Amûdê', 'عامودا', '🏘️', 'city', 75),
  ('weje', 'Wêje', 'ئەدەب', '📚', 'topic', 207),
  ('siyaset', 'Siyaset', 'سیاسەت', '🏛️', 'topic', 229)
on conflict (slug) do update set kind = excluded.kind, sort = excluded.sort;
commit;
