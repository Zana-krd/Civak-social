-- Removes the four region communities (Başûr, Bakur, Rojava, Rojhilat). Cities and provinces stay. Safe to re-run.
begin;
delete from public.communities where slug in ('basur','bakur','rojava','rojhilat');
commit;
