-- tdJamaat: the captain is a person, not a password (December 2026).
-- Run once in the Supabase SQL Editor, after people-2026-12.sql and
-- staff-photos-2026-12.sql. Safe to run again.
--
-- Until now a house's captain worked through the house's shared login (the
-- "leader" account). Now a captain may simply sign in with their OWN account
-- (Google, or email and password): whoever the roster names as the house's
-- captain (members.role = 'imam') and whose address the admin wrote in
-- "Мүчөлөрдүн кирүүсү" gets the captain's rights for that house, at once.
-- When the admin names a new captain in the roster, the rights move to them
-- by themselves: no password changes hands. The house logins keep working.

-- ---------------------------------------------------------------- who captains
-- The house a personal account captains (the roster's captain), or nothing.
create or replace function person_captain_house() returns uuid
language sql stable security definer set search_path = public as $$
  select m.house_id
    from member_accounts a
    join members m on m.id = a.member_id
   where a.user_id = auth.uid()
     and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = ''
     and m.role = 'imam'
     and coalesce(m.active, true)
   order by m.display_order, m.created_at
   limit 1;
$$;
revoke all on function person_captain_house() from public, anon;
grant execute on function person_captain_house() to authenticated;

-- The house whose captain is signed in: the house login's, or the person's.
create or replace function current_house_id() returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    case when auth.jwt() -> 'app_metadata' ->> 'role' = 'leader'
         then nullif(auth.jwt() -> 'app_metadata' ->> 'house_id', '')::uuid end,
    person_captain_house());
$$;

-- The role as the database reads it: a person who captains is a 'leader'.
create or replace function jwt_role() returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(auth.jwt() -> 'app_metadata' ->> 'role', ''),
                  case when person_captain_house() is not null then 'leader' else 'member' end);
$$;

create or replace function writer_role() returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(auth.jwt() -> 'app_metadata' ->> 'role', ''),
                  case when auth.uid() is null then 'database'
                       when person_captain_house() is not null then 'leader'
                       else 'member' end);
$$;

-- For the app: the house this person captains, or null.
create or replace function my_captain() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when h.id is null then null else jsonb_build_object('house_id', h.id, 'house_name', h.name) end
    from (select person_captain_house() as hid) x
    left join houses h on h.id = x.hid;
$$;
revoke all on function my_captain() from public, anon;
grant execute on function my_captain() to authenticated;

-- ---------------------------------------------------------------- chats
-- A captain writing from their own account signs with their own name.
create or replace function prepare_jamaat_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  new.created_at := now();
  new.body := btrim(new.body);
  new.author_role := jwt_role();
  if new.author_role in ('admin', 'inspector', 'admin2') then
    new.member_id := null;
    new.house_id := null;
  elsif new.author_role = 'leader' then
    new.house_id := current_house_id();
    if new.member_id is not null and not exists (select 1 from members x where x.id = new.member_id and x.house_id = new.house_id) then
      new.member_id := null;
    end if;
    -- From one's own account (not the house login): one's own name.
    if new.member_id is null and current_member_id() is not null then
      new.member_id := current_member_id();
    end if;
  else
    new.member_id := current_member_id();
    new.house_id := member_house_id();
  end if;
  new.author_name := case when new.author_role in ('admin', 'admin2', 'inspector') then own_display_name(auth.uid())
                          else (select x.name from members x where x.id = new.member_id) end;
  new.house_name := (select h.name from houses h where h.id = new.house_id);
  return new;
end;
$$;

notify pgrst, 'reload schema';

-- Check: each house's captain, and whether they can already sign in as themselves.
select h.name as house, m.name as captain,
       case when a.user_id is not null then 'yes: ' || a.email
            when a.email is not null then 'address written, not signed in yet: ' || a.email
            else 'no address written for the captain' end as own_account
  from houses h
  left join lateral (select m.* from members m where m.house_id = h.id and m.role = 'imam' and coalesce(m.active, true)
                      order by m.display_order, m.created_at limit 1) m on true
  left join member_accounts a on a.member_id = m.id
 order by h.name;
