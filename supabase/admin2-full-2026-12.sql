create or replace function is_admin() returns boolean
language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'admin2'), false);
$$;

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
    new.verified := new.created_by_role in ('admin', 'admin2', 'leader');
  elsif writer_role() not in ('admin', 'admin2', 'leader') then
    new.verified := old.verified;   -- only staff confirm
  end if;
  return new;
end;
$$;

select email, raw_app_meta_data ->> 'role' as role from auth.users
where raw_app_meta_data ->> 'role' in ('admin', 'admin2');
