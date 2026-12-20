-- The camp: a book is 2 points a page (the Quran in Russian 2, in Arabic 10).
-- Run in the Supabase SQL Editor (new query, nothing highlighted).
update camps set points = points || '{"book":[2,1]}'::jsonb where closed_at is null;
alter table camps alter column points set default
  '{"quran":[10,1],"quran_ru":[2,1],"cevsen":[1,1],"book":[2,1],"salawat":[1,150],"qada":[30,5]}'::jsonb;
select name, points -> 'quran' as arabic, points -> 'quran_ru' as russian, points -> 'book' as book from camps where closed_at is null;
