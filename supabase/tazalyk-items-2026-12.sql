alter table house_tazalyk add column if not exists items jsonb;
update house_tazalyk set items = (select tazalyk_items from season_settings where id = 1) where items is null;

create or replace function check_house_tazalyk() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  k text;
  v jsonb;
begin
  if current_setting('tdjamaat.renaming', true) = '1' then
    return new;
  end if;
  if jsonb_typeof(new.scores) <> 'object' then
    raise exception 'Тазалык: scores must be an object' using errcode = '22023';
  end if;
  for k, v in select * from jsonb_each(new.scores) loop
    if jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric not in (0, 1, 2, 3, 4, 5) then
      raise exception 'Тазалык: «%» must be a whole number from 0 to 5', k using errcode = '22023';
    end if;
  end loop;

  if not is_admin() and exists (select 1 from weeks w where w.week_number = new.week_number and w.locked) then
    raise exception '%-апта кулпуланган — өзгөртүү үчүн админге кайрылыңыз.', new.week_number using errcode = 'P0001';
  end if;

  new.items := (select tazalyk_items from season_settings where id = 1);
  new.saved_by_role := coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'database');
  new.updated_at := now();
  return new;
end;
$$;

create or replace function set_tazalyk_items(p_items jsonb, p_renames jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  n int;
  k text;
  v text;
begin
  if not (is_admin() or coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'inspector') then
    raise exception 'Тазалык пункттарын icl же админ гана өзгөртөт.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) <> 'array' then
    raise exception 'items must be a list' using errcode = '22023';
  end if;
  select count(*) into n from jsonb_array_elements_text(p_items) e where btrim(e) <> '';
  if n < 1 or n > 12 then
    raise exception 'Пункттар 1ден 12ге чейин болот.' using errcode = '22023';
  end if;
  if (select count(distinct lower(btrim(e))) from jsonb_array_elements_text(p_items) e) <> jsonb_array_length(p_items)
     or exists (select 1 from jsonb_array_elements_text(p_items) e where btrim(e) = '' or length(btrim(e)) > 60) then
    raise exception 'Ар бир пункттун аты башка болсун, 60 тамгадан ашпасын.' using errcode = '22023';
  end if;

  perform set_config('tdjamaat.renaming', '1', true);
  for k, v in select key, value #>> '{}' from jsonb_each(coalesce(p_renames, '{}'::jsonb)) loop
    if k is null or v is null or btrim(v) = '' or k = v then continue; end if;
    update house_tazalyk
       set scores = case when scores ? k then (scores - k) || jsonb_build_object(btrim(v), scores -> k) else scores end,
           items = case when items is null then null
                        else (select jsonb_agg(case when e = k then to_jsonb(btrim(v)) else to_jsonb(e) end order by i)
                                from jsonb_array_elements_text(items) with ordinality as x(e, i)) end
     where scores ? k or items ? k;
  end loop;
  perform set_config('tdjamaat.renaming', '0', true);

  update season_settings
     set tazalyk_items = (select jsonb_agg(btrim(e) order by i) from jsonb_array_elements_text(p_items) with ordinality as x(e, i)),
         updated_at = now()
   where id = 1;
end;
$$;
revoke all on function set_tazalyk_items(jsonb, jsonb) from public, anon;
grant execute on function set_tazalyk_items(jsonb, jsonb) to authenticated;

select tazalyk_items from season_settings where id = 1;
select count(*) filter (where items is null) as ratings_without_list from house_tazalyk;
