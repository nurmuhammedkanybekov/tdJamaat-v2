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

-- ---------------------------------------------------------------- the address, as Gmail reads it
-- Gmail ignores dots and anything after a "+" in the name, and capitals
-- anywhere: kadyrov.muhammed@gmail.com, KadyrovMuhammed@gmail.com and
-- kadyrovmuhammed+tdj@gmail.com are one inbox. The address the admin wrote and
-- the one Google reports are compared the way Gmail reads them, so a dot more
-- or less never keeps a member (or a captain) out.
create or replace function norm_email(e text) returns text
language sql immutable as $$
  select case
    when split_part(lower(btrim(e)), '@', 2) in ('gmail.com', 'googlemail.com')
      then replace(split_part(split_part(lower(btrim(e)), '@', 1), '+', 1), '.', '') || '@gmail.com'
    else lower(btrim(e)) end;
$$;

-- Tying the account when the person signs in (as before, by the Gmail-wise address).
create or replace function link_member_account() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  addr text;
  confirmed boolean;
  rec record;
begin
  if uid is null or coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> '' then
    return null;
  end if;
  select lower(u.email), u.email_confirmed_at is not null into addr, confirmed from auth.users u where u.id = uid;
  if addr is null or not confirmed then
    return null;
  end if;
  -- One member per account: the first one written with this address.
  update member_accounts a set user_id = uid, linked_at = coalesce(a.linked_at, now())
   where a.member_id = (select a2.member_id from member_accounts a2
                         where norm_email(a2.email) = norm_email(addr) and (a2.user_id is null or a2.user_id = uid)
                         order by (a2.user_id = uid) desc nulls last, a2.created_at limit 1)
     and not exists (select 1 from member_accounts b where b.user_id = uid and b.member_id <> a.member_id);
  select m.id, m.name, m.house_id, h.name as house_name into rec
    from member_accounts a join members m on m.id = a.member_id join houses h on h.id = m.house_id
   where a.user_id = uid;
  if not found then
    return null;
  end if;
  return jsonb_build_object('member_id', rec.id, 'name', rec.name, 'house_id', rec.house_id, 'house_name', rec.house_name);
end;
$$;
revoke all on function link_member_account() from public, anon;
grant execute on function link_member_account() to authenticated;

-- Writing an address ties an account already signed in with it (Gmail-wise too).
create or replace function prepare_member_account() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  new.email := lower(btrim(new.email));
  if tg_op = 'INSERT' or new.email is distinct from old.email then
    new.user_id := null;
    new.linked_at := null;
    select u.id, now() into new.user_id, new.linked_at
      from auth.users u
     where norm_email(u.email) = norm_email(new.email)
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

-- Those still waiting whose Google address differs only by a dot or a capital.
update member_accounts a
   set user_id = x.uid, linked_at = now()
  from (select distinct on (u.id) u.id as uid, a2.member_id
          from member_accounts a2
          join auth.users u on norm_email(u.email) = norm_email(a2.email)
         where a2.user_id is null
           and u.email_confirmed_at is not null
           and coalesce(u.raw_app_meta_data ->> 'role', '') = ''
           and not exists (select 1 from member_accounts b where b.user_id = u.id)
         order by u.id, a2.created_at) x
 where a.member_id = x.member_id;

-- Why a member is not in yet, for the captain who wrote the address (and
-- the admin): no account with this address yet / the account's email is
-- not confirmed / it is a jamaat (staff) login / it is already tied to
-- another member / ready (it ties itself the next time they open the app).
create or replace function member_account_states() returns table (member_id uuid, state text)
language sql stable security definer set search_path = public, auth as $$
  select a.member_id,
         case when u.id is null then 'no-account'
              when coalesce(u.raw_app_meta_data ->> 'role', '') <> '' then 'staff'
              when u.email_confirmed_at is null then 'unconfirmed'
              when exists (select 1 from member_accounts b where b.user_id = u.id) then 'other-member'
              else 'ready' end
    from member_accounts a
    left join lateral (select u.* from auth.users u
                        where norm_email(u.email) = norm_email(a.email)
                        order by (u.email_confirmed_at is not null) desc, u.created_at
                        limit 1) u on true
   where a.user_id is null
     and (is_admin() or is_my_member(a.member_id));
$$;
revoke all on function member_account_states() from public, anon;
grant execute on function member_account_states() to authenticated;

notify pgrst, 'reload schema';

-- Check: everyone with an address written who is not in yet, and why.
select h.name as house, m.name as member, a.email,
       case when u.id is null then 'no account with this address yet (they must sign up or use Google)'
            when coalesce(u.raw_app_meta_data ->> 'role', '') <> '' then 'this is a jamaat login, write a personal address'
            when u.email_confirmed_at is null then 'account made, email not confirmed (link in their inbox or spam)'
            when exists (select 1 from member_accounts b where b.user_id = u.id) then 'this account is tied to another member'
            else 'ready: ties itself when they open the site' end as why
  from member_accounts a
  join members m on m.id = a.member_id
  join houses h on h.id = m.house_id
  left join lateral (select u.* from auth.users u where norm_email(u.email) = norm_email(a.email)
                      order by (u.email_confirmed_at is not null) desc, u.created_at limit 1) u on true
 where a.user_id is null
 order by h.name, m.name;
