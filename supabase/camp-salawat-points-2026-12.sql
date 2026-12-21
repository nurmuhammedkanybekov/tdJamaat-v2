update public.camps
   set points = jsonb_set(points, '{salawat}', '[1, 150]'::jsonb)
 where closed_at is null;

alter table public.camps
  alter column points set default '{"quran":[10,1],"cevsen":[1,1],"book":[5,1],"salawat":[1,150],"qada":[30,5]}'::jsonb;

select name, points->'salawat' as salawat from public.camps where closed_at is null;
