-- Camp points: salawat counts 1 point for every 150 (was 5 points for 150).
-- Changes the running camp(s) and the default for new camps. The board is
-- worked out from the totals with the points as they are, so every place
-- and score updates at once; nothing logged is lost.
update public.camps
   set points = jsonb_set(points, '{salawat}', '[1, 150]'::jsonb)
 where closed_at is null;

alter table public.camps
  alter column points set default '{"quran":[10,1],"cevsen":[1,1],"book":[5,1],"salawat":[1,150],"qada":[30,5]}'::jsonb;

-- check
select name, points->'salawat' as salawat from public.camps where closed_at is null;
