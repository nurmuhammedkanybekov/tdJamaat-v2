-- Ending a season safely: the winners are kept as they were on that day, a second press cannot make an empty season, and an ending can be taken back.
alter table seasons add column if not exists locked_at_end int[];

create table if not exists season_results (
  season_id int primary key references seasons(id) on delete cascade,
  result jsonb not null check (pg_column_size(result) <= 65536),
  published_at timestamptz not null default now()
);
alter table season_results enable row level security;
drop policy if exists "jamaat reads season results" on season_results;
create policy "jamaat reads season results" on season_results for select to authenticated
  using (can_view_results() or current_member_id() is not null);
drop policy if exists "admin writes season results" on season_results;
create policy "admin writes season results" on season_results for all to authenticated
  using (is_admin()) with check (is_admin());
revoke all on season_results from anon;
grant select, insert, update, delete on season_results to authenticated;

create or replace function start_new_season(new_name text, lock_finished boolean default true) returns int
language plpgsql security definer set search_path = public as $$
declare
  cur seasons%rowtype;
  last_wk int;
  new_id int;
  shut int[] := '{}';
begin
  if not is_admin() then
    raise exception 'Жаңы сезонду админ гана баштай алат.' using errcode = '42501';
  end if;
  if coalesce(trim(new_name), '') = '' then
    raise exception 'Жаңы сезондун атын жазыңыз.';
  end if;
  lock table seasons in share row exclusive mode;

  select * into cur from seasons where last_week is null;
  select coalesce(max(week_number), 0) into last_wk from weeks;

  if cur.id is not null then
    if last_wk < cur.first_week then
      raise exception 'Бул сезондо апта ачыла элек, аны аяктоого болбойт.';
    end if;
    if lock_finished then
      select coalesce(array_agg(week_number order by week_number), '{}') into shut
        from weeks where week_number between cur.first_week and last_wk and not coalesce(locked, false);
      update weeks set locked = true where week_number = any(shut);
    end if;
    update seasons set last_week = last_wk, locked_at_end = shut where id = cur.id;
  end if;

  insert into seasons (name, first_week) values (trim(new_name), last_wk + 1) returning id into new_id;
  return new_id;
end;
$$;
revoke all on function start_new_season(text, boolean) from public, anon;
grant execute on function start_new_season(text, boolean) to authenticated;

create or replace function undo_new_season() returns int
language plpgsql security definer set search_path = public as $$
declare
  cur seasons%rowtype;
  old seasons%rowtype;
begin
  if not is_admin() then
    raise exception 'Муну админ гана кыла алат.' using errcode = '42501';
  end if;
  lock table seasons in share row exclusive mode;
  select * into cur from seasons where last_week is null;
  select * into old from seasons where last_week is not null order by first_week desc, id desc limit 1;
  if cur.id is null or old.id is null then
    raise exception 'Кайтара турган сезон жок.';
  end if;
  if exists (select 1 from weeks where week_number >= cur.first_week) then
    raise exception 'Жаңы сезондо апта ачылган, аны кайтарууга болбойт.';
  end if;
  delete from seasons where id = cur.id;
  update weeks set locked = false where week_number = any(coalesce(old.locked_at_end, '{}'));
  update seasons set last_week = null, locked_at_end = null where id = old.id;
  delete from season_results where season_id = old.id;
  return old.id;
end;
$$;
revoke all on function undo_new_season() from public, anon;
grant execute on function undo_new_season() to authenticated;

create or replace function public.results_version()
returns text
language plpgsql stable security invoker set search_path = public
as $$
declare
  t text;
  h text;
  acc text := '';
begin
  foreach t in array array[
    'houses', 'members', 'weeks', 'weekly_metrics', 'house_activity',
    'season_settings', 'seasons', 'season_results', 'house_tazalyk',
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

notify pgrst, 'reload schema';

select name, first_week, coalesce(last_week::text, 'now') as last_week, (select count(*) from weeks w where w.week_number >= s.first_week and (s.last_week is null or w.week_number <= s.last_week)) as weeks
from seasons s order by first_week;
