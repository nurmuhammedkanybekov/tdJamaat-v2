alter table house_messages alter column member_id drop not null;

create or replace function can_speak_as(m uuid, h uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members x where x.id = m and x.house_id = h)
     and (   (m = current_member_id() and h = member_house_id())
          or (h = current_house_id()));
$$;

create or replace function prepare_house_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  new.body := btrim(new.body);
  new.author_role := coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'member');
  if new.author_role = 'admin' then new.member_id := null; end if;
  return new;
end;
$$;

drop policy if exists "write house_messages" on house_messages;
create policy "write house_messages" on house_messages for insert to authenticated
  with check (
    (member_id is null and is_admin())
    or (member_id is not null and can_speak_as(member_id, house_id))
  );

notify pgrst, 'reload schema';

select 'admin writes as Админ' as done;
