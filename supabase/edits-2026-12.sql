drop policy if exists "member fixes own note" on memorization;
create policy "member fixes own note" on memorization for update to authenticated
  using (member_id = current_member_id() and not verified)
  with check (member_id = current_member_id() and not verified);

select policyname, cmd from pg_policies where tablename = 'memorization' order by policyname;
