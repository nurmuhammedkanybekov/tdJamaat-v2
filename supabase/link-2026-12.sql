create or replace function prepare_member_account() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  new.email := lower(btrim(new.email));
  if tg_op = 'INSERT' or new.email is distinct from old.email then
    new.user_id := null;
    new.linked_at := null;
    select u.id, now() into new.user_id, new.linked_at
      from auth.users u
     where lower(u.email) = new.email
       and u.email_confirmed_at is not null
       and coalesce(u.raw_app_meta_data ->> 'role', '') = ''
       and not exists (select 1 from member_accounts a where a.user_id = u.id and a.member_id <> new.member_id)
     order by u.created_at
     limit 1;
  end if;
  new.created_by_role := coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'database');
  return new;
end;
$$;

drop trigger if exists prepare_member_account on member_accounts;
create trigger prepare_member_account before insert or update of email, member_id on member_accounts
  for each row execute function prepare_member_account();

update member_accounts a
   set user_id = u.id, linked_at = now()
  from auth.users u
 where a.user_id is null
   and lower(u.email) = a.email
   and u.email_confirmed_at is not null
   and coalesce(u.raw_app_meta_data ->> 'role', '') = ''
   and not exists (select 1 from member_accounts b where b.user_id = u.id);

select h.name as house, m.name as member, a.email
  from member_accounts a
  join members m on m.id = a.member_id
  join houses h on h.id = m.house_id
 where a.user_id is null
 order by h.name, m.name;
