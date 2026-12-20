-- The camp (2026-12): the Quran read in Russian counts on its own (3 points a
-- page; in Arabic still 10), a book is 3 points a page, and no one can add
-- more in a day than a person can do (so the board cannot be pushed up by hand).
-- Run in the Supabase SQL Editor (new query, nothing highlighted). Safe to run again.

alter table camp_log drop constraint if exists camp_log_kind_check;
alter table camp_log add constraint camp_log_kind_check
  check (kind in ('quran', 'quran_ru', 'cevsen', 'book', 'salawat', 'qada'));

update camps set points = points || '{"quran_ru":[3,1],"book":[3,1]}'::jsonb where closed_at is null;
alter table camps alter column points set default
  '{"quran":[10,1],"quran_ru":[3,1],"cevsen":[1,1],"book":[3,1],"salawat":[1,150],"qada":[30,5]}'::jsonb;

create or replace function prepare_camp_log() returns trigger
language plpgsql security definer set search_path = public as $fn$
declare
  c camps;
  mine boolean := new.user_id = auth.uid();
  today_sum int;
  cap int;
begin
  select * into c from camps where id = new.camp_id;
  if c.id is null then raise exception 'no such camp'; end if;
  new.at := now();
  new.by := auth.uid();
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
  if not camp_open(c) and not is_admin() then
    raise exception 'the camp is not counting now';
  end if;
  if new.source = 'staff' and not is_admin() then new.source := 'hand'; end if;
  if abs(new.amount) > coalesce(('{"quran":604,"quran_ru":604,"cevsen":202,"book":1000,"salawat":20000,"qada":100}'::jsonb ->> new.kind)::int, 0) then
    raise exception 'too much at once';
  end if;
  -- Most one person can do in a day (all their logins together, Budapest day).
  if new.amount > 0 and not is_admin() then
    cap := ('{"quran":300,"quran_ru":300,"cevsen":202,"book":500,"salawat":30000,"qada":50}'::jsonb ->> new.kind)::int;
    select coalesce(sum(l.amount), 0) into today_sum
      from camp_log l join camp_people p on p.camp_id = l.camp_id and p.user_id = l.user_id
     where l.camp_id = new.camp_id and l.kind = new.kind and l.source <> 'staff'
       and (l.at at time zone 'Europe/Budapest')::date = (now() at time zone 'Europe/Budapest')::date
       and camp_person_key(p.user_id, p.member_id) = (select camp_person_key(q.user_id, q.member_id) from camp_people q
                                                       where q.camp_id = new.camp_id and q.user_id = new.user_id);
    if today_sum + new.amount > cap then
      raise exception 'daily limit';
    end if;
  end if;
  return new;
end;
$fn$;

select name, points from camps where closed_at is null;
