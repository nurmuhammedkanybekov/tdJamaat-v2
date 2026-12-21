-- Two "Balaton Camp" rows were made a few seconds apart. Everything of the
-- small one (11 people, 51 entries) moves into the main one (26 people);
-- the small one is then closed and moved out of the way. Nothing is deleted
-- except the small camp's duplicate places of people already in the main one.
begin;

alter table camp_people disable trigger camp_people_prepare;
-- people only in the small camp move over
update camp_people d set camp_id = '7108754c-2222-4541-b6f1-24af50934940'
 where d.camp_id = '12bd91ba-2b53-48c0-aa14-098eff0c0ce6'
   and not exists (select 1 from camp_people m
                    where m.camp_id = '7108754c-2222-4541-b6f1-24af50934940' and m.user_id = d.user_id);
-- in both: in the main camp they are "in" if they were in either
update camp_people m set status = 'in', decided_at = coalesce(m.decided_at, now())
  from camp_people d
 where m.camp_id = '7108754c-2222-4541-b6f1-24af50934940' and d.camp_id = '12bd91ba-2b53-48c0-aa14-098eff0c0ce6'
   and d.user_id = m.user_id and d.status = 'in' and m.status <> 'in';
delete from camp_people where camp_id = '12bd91ba-2b53-48c0-aa14-098eff0c0ce6';
alter table camp_people enable trigger camp_people_prepare;

-- every entry moves over, with its time and who wrote it
update camp_log set camp_id = '7108754c-2222-4541-b6f1-24af50934940'
 where camp_id = '12bd91ba-2b53-48c0-aa14-098eff0c0ce6';

-- the empty copy: closed and put in the past, so it is never shown again
update camps set name = 'Balaton Camp (copy, merged)', closed_at = now(),
       first_day = '2026-12-01', last_day = '2026-12-01', starts_at = '2026-12-01'
 where id = '12bd91ba-2b53-48c0-aa14-098eff0c0ce6';

commit;

-- check: one Balaton Camp with everyone (about 37 people, 580 entries)
select c.name, c.first_day, c.last_day, c.closed_at,
       c.points -> 'quran' as quran, c.points -> 'qada' as qada,
       (select count(*) from camp_people p where p.camp_id = c.id and p.status = 'in') as people_in,
       (select count(*) from camp_log l where l.camp_id = c.id) as entries
  from camps c order by c.created_at;
