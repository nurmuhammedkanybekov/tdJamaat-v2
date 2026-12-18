-- Members get in reliably (December 2026). A captain saved a person's Gmail,
-- the person signed in with Google, and still was not let in. Three causes:
--
--  1. The addresses did not match letter for letter. Gmail ignores dots and
--     capitals ("nurlan.bek@gmail.com" is "nurlanbek@gmail.com"), and some
--     people sign in as @googlemail.com. Now they are compared as Gmail does.
--  2. The account was linked to another roster entry before (an old house, a
--     duplicate, someone removed). One account may stand for one member, so
--     the new link failed. Now the newest address the captain saved wins: the
--     account moves to it.
--  3. The captain corrected an address, but the old account stayed linked to
--     the member, so the right person was refused. Now changing the address
--     undoes the old link.
--
-- At the end it links everyone whose address is already saved and who has
-- signed in. If someone is ever refused again, run only the last part
-- ("REPAIR") — it is safe to run as often as you like.

-- The address as Gmail reads it: lower case, no dots or +tags before @gmail.com.
create or replace function norm_email(e text) returns text
language sql immutable as $fn$
  select case
    when split_part(lower(btrim(e)), '@', 2) in ('gmail.com', 'googlemail.com')
      then replace(split_part(split_part(lower(btrim(e)), '@', 1), '+', 1), '.', '') || '@gmail.com'
    else lower(btrim(e))
  end;
$fn$;

create index if not exists member_accounts_norm_email on member_accounts (norm_email(email));

-- Signing in: link this account to the member whose saved address is its own.
create or replace function link_member_account() returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare
  uid uuid := auth.uid();
  addr text;
  confirmed boolean;
  target uuid;
  rec record;
begin
  if uid is null or coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> '' then
    return null;
  end if;
  select u.email, u.email_confirmed_at is not null into addr, confirmed from auth.users u where u.id = uid;
  if addr is null or not confirmed then
    return null;
  end if;
  -- The member whose address is this account's (newest saved first), not
  -- taken by another account that still exists.
  select a.member_id into target
    from member_accounts a
   where norm_email(a.email) = norm_email(addr)
     and (a.user_id is null or a.user_id = uid or not exists (select 1 from auth.users x where x.id = a.user_id))
   order by (a.user_id = uid) desc nulls last, a.created_at desc
   limit 1;
  if target is not null then
    -- One account, one member: the account leaves any other entry first.
    update member_accounts set user_id = null where user_id = uid and member_id <> target;
    update member_accounts set user_id = uid, linked_at = coalesce(linked_at, now()) where member_id = target;
  end if;
  select m.id, m.name, m.house_id, h.name as house_name into rec
    from member_accounts a join members m on m.id = a.member_id join houses h on h.id = m.house_id
   where a.user_id = uid;
  if not found then
    return null;
  end if;
  return jsonb_build_object('member_id', rec.id, 'name', rec.name, 'house_id', rec.house_id, 'house_name', rec.house_name);
end;
$fn$;
revoke all on function link_member_account() from public, anon;
grant execute on function link_member_account() to authenticated;

-- A new address for a member: whoever was linked by the old one is not any more.
create or replace function unlink_on_new_email() returns trigger
language plpgsql as $fn$
begin
  if norm_email(new.email) is distinct from norm_email(old.email) then
    new.user_id := null;
    new.linked_at := null;
  end if;
  return new;
end;
$fn$;
drop trigger if exists member_accounts_new_email on member_accounts;
create trigger member_accounts_new_email before update of email on member_accounts
  for each row execute function unlink_on_new_email();

-- ============================================================== REPAIR
-- Links every saved address to the account that signed in with it (if any),
-- then shows who is still waiting and why. Run it whenever someone says
-- "the captain saved my Gmail but I still can't get in".
update member_accounts a
   set user_id = u.id, linked_at = coalesce(a.linked_at, now())
  from auth.users u
 where a.user_id is null
   and u.email_confirmed_at is not null
   and coalesce(u.raw_app_meta_data ->> 'role', '') = ''
   and norm_email(u.email) = norm_email(a.email)
   and not exists (select 1 from member_accounts b where b.user_id = u.id);

select m.name as member, a.email as saved_address,
       case when a.user_id is not null then 'linked'
            when exists (select 1 from auth.users u where norm_email(u.email) = norm_email(a.email))
              then 'has signed in — run REPAIR again, or the account is linked to someone else'
            else 'has not signed in with this address yet'
       end as state
  from member_accounts a join members m on m.id = a.member_id
 order by (a.user_id is null) desc, m.name;
