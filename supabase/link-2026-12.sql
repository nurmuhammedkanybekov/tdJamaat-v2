-- tdJamaat: tie a member's Google account the moment their address is written
-- (December 2026). Run once in the Supabase SQL Editor, after
-- members-2026-11.sql. Safe to run again.
--
-- Before: the account was tied only when the person opened the site after
-- the captain wrote their address. Someone who signed in first and has not
-- come back since stayed "address written, not signed in yet".
-- Now: writing (or changing) the address ties an account that already signed
-- in with that confirmed address, at once. Those already waiting are tied
-- below.

create or replace function prepare_member_account() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  new.email := lower(btrim(new.email));
  if tg_op = 'INSERT' or new.email is distinct from old.email then
    new.user_id := null;
    new.linked_at := null;
    -- An account that already signed in with this confirmed address, has no
    -- staff role and is not tied to anyone else.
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

-- Those written before today and still waiting.
update member_accounts a
   set user_id = u.id, linked_at = now()
  from auth.users u
 where a.user_id is null
   and lower(u.email) = a.email
   and u.email_confirmed_at is not null
   and coalesce(u.raw_app_meta_data ->> 'role', '') = ''
   and not exists (select 1 from member_accounts b where b.user_id = u.id);

-- Check: who is still waiting (they have never signed in with that address).
select h.name as house, m.name as member, a.email
  from member_accounts a
  join members m on m.id = a.member_id
  join houses h on h.id = m.house_id
 where a.user_id is null
 order by h.name, m.name;
