begin;

alter table camp_log drop constraint if exists camp_log_amount_check;
alter table camp_log add constraint camp_log_amount_check check (amount <> 0 and amount between -100000 and 100000);

create or replace function camp_open(c camps) returns boolean
language sql stable as $fn$
  select now() >= c.starts_at
     and (c.closed_at is null or now() < c.closed_at)
     and now() < ((c.last_day + 1)::timestamp at time zone 'Europe/Budapest');
$fn$;

create or replace function prepare_camp_log() returns trigger
language plpgsql security definer set search_path = public as $fn$
declare
  c camps;
  mine boolean := new.user_id = auth.uid();
  uids uuid[];
  today_sum bigint;
  cap int;
  one int := ('{"quran":604,"quran_ru":604,"cevsen":1000,"book":1000,"salawat":50000,"qada":200}'::jsonb ->> new.kind)::int;
begin
  select * into c from camps where id = new.camp_id;
  if c.id is null then raise exception 'no such camp'; end if;
  new.at := now();
  new.by := auth.uid();
  if not camp_open(c) and not is_admin() then
    raise exception 'the camp is not counting now';
  end if;
  if not mine then
    if not camp_can_correct(new.camp_id, new.user_id) then
      raise exception 'not yours to change';
    end if;
    new.source := 'staff';
    return new;
  end if;
  if not exists (select 1 from camp_people p where p.camp_id = new.camp_id and p.user_id = new.user_id and p.status = 'in') then
    raise exception 'not in this camp';
  end if;
  if new.source = 'staff' and not is_admin() then new.source := 'hand'; end if;
  if abs(new.amount) > coalesce(one, 0) then
    raise exception 'too much at once' using detail = coalesce(one, 0)::text;
  end if;
  if new.amount > 0 and not is_admin() then
    cap := ('{"quran":1208,"quran_ru":1208,"cevsen":1000,"book":2000,"salawat":100000,"qada":500}'::jsonb ->> new.kind)::int;
    select array_agg(p.user_id) into uids
      from camp_people p, camp_people q
     where q.camp_id = new.camp_id and q.user_id = new.user_id and p.camp_id = q.camp_id
       and camp_person_key(p.user_id, p.member_id) = camp_person_key(q.user_id, q.member_id);
    select coalesce(sum(l.amount), 0) into today_sum
      from camp_log l
     where l.camp_id = new.camp_id and l.user_id = any(uids) and l.kind = new.kind and l.source <> 'staff'
       and l.at >= (date_trunc('day', now() at time zone 'Europe/Budapest') at time zone 'Europe/Budapest');
    if today_sum + new.amount > cap then
      raise exception 'daily limit' using detail = today_sum || '/' || cap;
    end if;
  end if;
  return new;
end;
$fn$;

drop policy if exists "camp people join" on camp_people;
create policy "camp people join" on camp_people for insert to authenticated
  with check (is_admin() or (user_id = auth.uid() and exists (
    select 1 from camps c where c.id = camp_id
       and (c.closed_at is null or now() < c.closed_at)
       and now() < ((c.last_day + 1)::timestamp at time zone 'Europe/Budapest'))));

create or replace function camp_days(p_camp uuid)
returns table (day date, kind text, amount bigint)
language sql stable security definer set search_path = public as $fn$
  select (l.at at time zone 'Europe/Budapest')::date, l.kind, sum(l.amount)
    from camp_log l
   where l.camp_id = p_camp and camp_can_see(p_camp)
   group by 1, 2 order by 1, 2;
$fn$;
revoke all on function camp_days(uuid) from public, anon;
grant execute on function camp_days(uuid) to authenticated;

update camps set last_day = '2026-12-23'
 where id = '7108754c-2222-4541-b6f1-24af50934940' and last_day < '2026-12-23';

commit;

select name, last_day,
       to_char(least(coalesce(closed_at, 'infinity'), (last_day + 1)::timestamp at time zone 'Europe/Budapest')
               at time zone 'Europe/Budapest', 'DD.MM.YYYY HH24:MI') as ends_budapest,
       camp_open(camps) as counting_now
  from camps where id = '7108754c-2222-4541-b6f1-24af50934940';
