drop policy if exists "camp people leave" on camp_people;
create policy "camp people leave" on camp_people for delete to authenticated
  using (is_admin() or (user_id = auth.uid() and (status = 'asked'
         or exists (select 1 from camps c where c.id = camp_id and now() < c.starts_at))));

delete from camp_people p
 where p.member_id is not null
   and exists (select 1 from camps c where c.id = p.camp_id and now() < c.starts_at)
   and not exists (select 1 from camp_log l where l.camp_id = p.camp_id and l.user_id = p.user_id);

update camps set last_day = '2026-12-22' where first_day = '2026-12-19';

select name, first_day, last_day, starts_at, (select count(*) from camp_people p where p.camp_id = camps.id) as registered from camps;
