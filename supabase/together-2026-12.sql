-- tdJamaat: the month challenge, the jamaat together (December 2026).
-- Run once in the Supabase SQL Editor, after month-challenges-2026-12.sql.
-- Safe to run again.
--
-- What everyone who took the month challenge did, added up: no names, no
-- order, no house. The app shows it as "the jamaat together" (so many fasts,
-- nights, pages, Jawshan sections). Anyone signed in may read the sums;
-- nobody can read another person's row through it.

create or replace function mc_days(p jsonb, k text) returns int
language sql immutable as $$
  select count(distinct v)::int from (
    select jsonb_array_elements_text(case when jsonb_typeof(p -> 'd' -> k) = 'array' then p -> 'd' -> k else '[]'::jsonb end) v
    union
    select jsonb_array_elements_text(case when jsonb_typeof(p -> 'auto' -> 'd' -> k) = 'array' then p -> 'auto' -> 'd' -> k else '[]'::jsonb end)
  ) x where v ~ '^\d+$' and v::int >= coalesce(case when jsonb_typeof(p -> 'from') = 'number' then (p ->> 'from')::int end, 1);
$$;

create or replace function mc_amount(p jsonb, k text) returns numeric
language sql immutable as $$
  select coalesce(case when jsonb_typeof(p -> 'n' -> k) = 'number' then (p -> 'n' ->> k)::numeric end, 0)
       + coalesce(case when jsonb_typeof(p -> 'auto' -> 'n' -> k) = 'number' then (p -> 'auto' -> 'n' ->> k)::numeric end, 0);
$$;

create or replace function month_together(p_month text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then null else jsonb_build_object(
    'people',   count(*),
    'fasts',    coalesce(sum(mc_days(progress, 'fast')), 0),
    'nights',   coalesce(sum(mc_days(progress, 'tahajjud')), 0),
    'tarawih',  coalesce(sum(mc_days(progress, 'tarawih')), 0),
    'pages',    coalesce(round(sum(mc_amount(progress, 'quran'))), 0),
    'sections', coalesce(round(sum(mc_amount(progress, 'cevsen'))), 0),
    'books',    coalesce(round(sum(mc_amount(progress, 'risale') + mc_amount(progress, 'pirlanta'))), 0)
  ) end
  from month_challenges
  where month = p_month;
$$;
revoke all on function month_together(text) from public, anon;
grant execute on function month_together(text) to authenticated;

notify pgrst, 'reload schema';

-- Check: this month's sums.
select month_together(m.month) from (select max(month) as month from month_challenges) m;
