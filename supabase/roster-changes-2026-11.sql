create or replace function keep_targets_on_weekly_metrics() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  kept jsonb;
  member_role text;
  season_start int;
begin
  if current_house_id() is null then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    new.target := old.target;
    return new;
  end if;

  season_start := coalesce(season_start_for_week(new.week_number), 0);
  select m.role into member_role from members m where m.id = new.member_id;

  select wm.target into kept
  from weekly_metrics wm
  where wm.member_id = new.member_id
    and wm.week_number < new.week_number
    and wm.week_number >= season_start
    and wm.role is not distinct from member_role
  order by wm.week_number desc
  limit 1;

  if kept is null then
    select s.role_targets -> member_role into kept from season_settings s where s.id = 1;
  end if;

  new.target := coalesce(kept, new.target);
  return new;
end;
$$;

create or replace function snapshot_member_house() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m_house uuid;
  m_role text;
begin
  if tg_op = 'UPDATE' then
    if is_admin() then
      new.house_id := coalesce(new.house_id, old.house_id);
      new.role := coalesce(new.role, old.role);
    else
      new.house_id := coalesce(old.house_id, new.house_id);
      new.role := coalesce(old.role, new.role);
    end if;
  end if;
  if new.house_id is null or new.role is null then
    select m.house_id, m.role into m_house, m_role from members m where m.id = new.member_id;
    new.house_id := coalesce(new.house_id, m_house);
    new.role := coalesce(new.role, m_role);
  end if;
  return new;
end;
$$;

drop policy if exists "leader/admin write weekly_metrics" on weekly_metrics;
create policy "leader/admin write weekly_metrics" on weekly_metrics
  for all to authenticated
  using (
    is_admin()
    or house_id = current_house_id()
    or (house_id is null and member_id in (select id from members where house_id = current_house_id()))
  )
  with check (
    is_admin()
    or house_id = current_house_id()
    or (house_id is null and member_id in (select id from members where house_id = current_house_id()))
  );

notify pgrst, 'reload schema';

select 'plans follow the role' as check_item,
       case when prosrc like '%is not distinct from member_role%' then 'ok' else 'MISSING' end as result
from pg_proc where proname = 'keep_targets_on_weekly_metrics'
union all
select 'admin can set a week''s house/role',
       case when prosrc like '%if is_admin() then%' then 'ok' else 'MISSING' end
from pg_proc where proname = 'snapshot_member_house'
union all
select 'leaders write their own house''s weeks',
       case when count(*) = 1 then 'ok' else 'MISSING' end
from pg_policies where tablename = 'weekly_metrics' and policyname = 'leader/admin write weekly_metrics';
