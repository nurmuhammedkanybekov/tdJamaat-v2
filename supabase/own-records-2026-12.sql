create or replace function prepare_recitation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.house_id is null or tg_op = 'INSERT' then
    select m.house_id into new.house_id from members m where m.id = new.member_id;
  end if;
  if new.category = 'quran' then
    new.amount := new.ayah_to - new.ayah_from + 1;
  end if;
  if tg_op = 'INSERT' then
    new.created_by_role := writer_role();
    new.verified := new.created_by_role in ('admin', 'leader');
  elsif writer_role() not in ('admin', 'leader') then
    if (new.category, new.title, new.surah, new.ayah_from, new.ayah_to, new.amount, new.recited_on)
       is distinct from (old.category, old.title, old.surah, old.ayah_from, old.ayah_to, old.amount, old.recited_on) then
      new.verified := false;
    else
      new.verified := old.verified;
    end if;
  end if;
  return new;
end;
$$;

drop policy if exists "member fixes own note" on memorization;
create policy "member fixes own note" on memorization for update to authenticated
  using (member_id = current_member_id())
  with check (member_id = current_member_id());

drop policy if exists "member takes back own note" on memorization;
create policy "member takes back own note" on memorization for delete to authenticated
  using (member_id = current_member_id());

select policyname, cmd from pg_policies where tablename = 'memorization' order by policyname;
