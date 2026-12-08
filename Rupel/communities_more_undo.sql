-- removes the extra communities added by communities_more.sql (members of those are removed too); the original 14 stay
begin;
delete from public.communities where slug not in ('hewler','silemani','duhok','amed','almanya','swed','awistirya','helbest','muzik','cirok','xwarin','ziman','werzis','teknik');
commit;
