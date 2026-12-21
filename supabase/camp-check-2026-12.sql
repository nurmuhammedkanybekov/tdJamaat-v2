-- Which camps are there: people in each and entries. Read only, changes nothing.
select c.name, c.first_day, c.last_day, c.closed_at, c.created_at,
       c.points -> 'quran' as quran, c.points -> 'qada' as qada,
       (select count(*) from camp_people p where p.camp_id = c.id and p.status = 'in') as people_in,
       (select count(*) from camp_people p where p.camp_id = c.id and p.status = 'no') as people_removed,
       (select count(*) from camp_log l where l.camp_id = c.id) as entries,
       c.id
  from camps c
 order by c.created_at;
