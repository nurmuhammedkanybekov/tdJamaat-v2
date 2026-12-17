-- Results: a fingerprint, so an unchanged season is not downloaded again
-- (December 2026).
--
-- The results screen used to download every results table again on each
-- refresh. Now it first asks results_version(): one short text that changes
-- whenever any row it can read changes (added, edited or removed). When the
-- text is the same as last time, nothing else is downloaded.
--
-- security invoker: the function sees exactly the rows the person asking
-- may see (the same row-level security as the tables themselves), so it
-- reveals nothing new. Tables that do not exist are skipped. Safe to re-run.

create or replace function public.results_version()
returns text
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  t text;
  h text;
  acc text := '';
begin
  foreach t in array array[
    'houses', 'members', 'weeks', 'weekly_metrics', 'house_activity',
    'season_settings', 'seasons', 'house_tazalyk',
    'memorization', 'memorization_goals', 'study_log', 'plan_events'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('select coalesce(md5(string_agg(x::text, %L order by x::text)), %L) from public.%I x', ',', '-', t) into h;
      acc := acc || t || ':' || h || ';';
    end if;
  end loop;
  return md5(acc);
end;
$$;

revoke all on function public.results_version() from public, anon;
grant execute on function public.results_version() to authenticated;

-- Check: a 32-character text (the fingerprint for the account running this).
select public.results_version();
