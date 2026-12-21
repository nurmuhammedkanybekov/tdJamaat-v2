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

select public.results_version();
