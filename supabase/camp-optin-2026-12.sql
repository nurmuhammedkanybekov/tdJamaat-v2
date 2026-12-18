-- Camp: registering is each person's own choice (December 2026).
-- Before this, the app put every member in by itself. Now a member taps
-- "Катталуу" (in at once), a guest asks (the admin accepts), and either may
-- withdraw until the camp starts; the admin may take anyone out.
-- Safe to run again.

-- Withdraw: while asking, or before the camp starts.
drop policy if exists "camp people leave" on camp_people;
create policy "camp people leave" on camp_people for delete to authenticated
  using (is_admin() or (user_id = auth.uid() and (status = 'asked'
         or exists (select 1 from camps c where c.id = camp_id and now() < c.starts_at))));

-- Those the app put in by itself, before the camp started and with nothing
-- counted: out again, so only those who register are in.
delete from camp_people p
 where p.member_id is not null
   and exists (select 1 from camps c where c.id = p.camp_id and now() < c.starts_at)
   and not exists (select 1 from camp_log l where l.camp_id = p.camp_id and l.user_id = p.user_id);

-- The camp ends on the 22nd.
update camps set last_day = '2026-12-22' where first_day = '2026-12-19';

select name, first_day, last_day, starts_at, (select count(*) from camp_people p where p.camp_id = camps.id) as registered from camps;
