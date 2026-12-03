-- ============================================================================
-- tdJamaat — the December 2026 update.
--
--   Supabase → SQL Editor → New query → paste this whole file → Run.
--   Safe to run more than once. Needs every earlier file (1–29 in SETUP.md).
-- ============================================================================

-- ---------------------------------------------------------------- reactions
-- Any one emoji as a reaction (was nine fixed ones).
alter table house_message_amins drop constraint if exists house_reaction_emoji;
alter table house_message_amins add constraint house_reaction_emoji check (char_length(emoji) between 1 and 8);
alter table jamaat_message_amins drop constraint if exists jamaat_reaction_emoji;
alter table jamaat_message_amins add constraint jamaat_reaction_emoji check (char_length(emoji) between 1 and 8);

-- ---------------------------------------------------------------- speed
-- The newest messages of a conversation come first, fast, however long it grows.
create index if not exists idx_jamaat_messages_room on jamaat_messages (room, created_at desc);
create index if not exists idx_house_messages_house_time on house_messages (house_id, created_at desc);

-- ---------------------------------------------------------------- a second admin
-- A second admin login: admin2@tdjamaat.internal, role 'admin2'. It signs in
-- on the same "Админ" tab with its own password and is shown as "Админ"
-- everywhere. It sees everything the admin sees (every house's results,
-- Тазалык, plans, photos, the jamaat's chats including the captains' room),
-- writes in those chats and posts Жамааттан кабар, and changes nothing else:
-- no results, accounts, seasons or settings. House chats stay the houses' own.
--
-- First create the account (no password ever goes into this file):
--   Supabase → Authentication → Users → Add user → Create new user
--     Email: admin2@tdjamaat.internal · Password: its own password (not the admin's) · [x] Auto Confirm User
-- then run this file (it gives that account the role).

update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin2"}'::jsonb
where email = 'admin2@tdjamaat.internal';

create or replace function is_admin2() returns boolean
language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin2', false);
$$;

-- Seeing results (and everything read the same way): now also the second admin.
create or replace function can_view_results() returns boolean
language sql stable as $$
  select is_admin() or is_admin2() or current_house_id() is not null;
$$;

-- The jamaat's chats: the second admin is in the jamaat's room and the captains' room.
create or replace function can_read_room(r text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case c.audience
      when 'all'    then is_admin() or jwt_role() in ('leader', 'inspector', 'admin2') or member_house_id() is not null
      when 'staff'  then is_admin() or jwt_role() in ('leader', 'inspector', 'admin2')
      when 'custom' then c.created_by = auth.uid()
                      or exists (select 1 from chat_room_members m where m.room = c.id and m.user_id = auth.uid())
      else false
    end
    from chat_rooms c where c.id = r), false);
$$;

-- Its own name (e.g. "Daniel"): kept on the account (user_metadata
-- display_name), which only that account can change, from its menu on the site.
create or replace function own_display_name(u uuid) returns text
language sql stable security definer set search_path = public, auth as $$
  select nullif(left(btrim(coalesce(raw_user_meta_data ->> 'display_name', '')), 40), '') from auth.users where id = u;
$$;
revoke all on function own_display_name(uuid) from public, anon, authenticated;

-- The second admin writes under its own name (no house, no person), shown with "Админ".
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
  else
    new.member_id := current_member_id();
    new.house_id := member_house_id();
  end if;
  new.author_name := case when new.author_role = 'admin2' then own_display_name(auth.uid())
                          else (select x.name from members x where x.id = new.member_id) end;
  new.house_name := (select h.name from houses h where h.id = new.house_id);
  return new;
end;
$$;

-- The second admin makes groups, like the admin and the captains.
create or replace function can_make_group() returns boolean
language sql stable as $$ select is_admin() or jwt_role() in ('leader', 'admin2'); $$;

-- Private messages: the second admin can be written to, and writes to anyone.
create or replace function dm_people() returns table (user_id uuid, name text, house_name text, role text)
language sql stable security definer set search_path = public, auth as $$
  with me as (
    select auth.uid() as uid, jwt_role() as r, coalesce(current_house_id(), member_house_id()) as h
  ), people as (
    select a.user_id, m.name, hs.name as house_name, 'member'::text as role, m.house_id
      from member_accounts a join members m on m.id = a.member_id join houses hs on hs.id = m.house_id
     where a.user_id is not null and coalesce(m.active, true)
    union all
    select u.id,
           case u.raw_app_meta_data ->> 'role' when 'admin' then 'Админ' when 'inspector' then 'icl' when 'admin2' then coalesce(own_display_name(u.id), 'Админ') else 'Капитан' end,
           hs.name, u.raw_app_meta_data ->> 'role', hs.id
      from auth.users u left join houses hs on hs.id = nullif(u.raw_app_meta_data ->> 'house_id', '')::uuid
     where u.raw_app_meta_data ->> 'role' in ('admin', 'leader', 'inspector', 'admin2')
  )
  select p.user_id, p.name, p.house_name, p.role
    from people p, me
   where me.uid is not null and p.user_id <> me.uid
     and (is_admin() or me.r in ('leader', 'inspector', 'admin2') or (me.r = 'member' and me.h is not null));
$$;
revoke all on function dm_people() from public, anon;
grant execute on function dm_people() to authenticated;

-- Жамааттан кабар: both admins post it.
drop policy if exists "admin writes announcements" on announcements;
create policy "admin writes announcements" on announcements for all to authenticated
  using (is_admin() or is_admin2()) with check (is_admin() or is_admin2());

notify pgrst, 'reload schema';

-- The second admin can also be a Google account. Its address goes in this
-- list (in the SQL Editor, never in this file: the repository is public):
--   insert into second_admins (email) values ('his.address@gmail.com');
-- Whoever signs in with Google using an address on the list gets the role
-- 'admin2' at once (and keeps it while the address stays listed). To hand
-- it to someone else: delete the old address, insert the new one.
create table if not exists second_admins (email text primary key check (email = lower(btrim(email))));
alter table second_admins enable row level security;
revoke all on second_admins from anon, authenticated;

create or replace function give_second_admin() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if exists (select 1 from public.second_admins a where a.email = lower(btrim(new.email))) then
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) || '{"role": "admin2"}'::jsonb;
  elsif new.raw_app_meta_data ->> 'role' = 'admin2' and coalesce(new.email, '') not like '%@tdjamaat.internal' then
    -- taken off the list: back to an ordinary personal account
    new.raw_app_meta_data := new.raw_app_meta_data - 'role';
  end if;
  return new;
end;
$$;
drop trigger if exists give_second_admin on auth.users;
create trigger give_second_admin before insert or update on auth.users
  for each row execute function give_second_admin();

-- Accounts already signed in with a listed address get the role now
-- (run this file again after changing the list, or just sign in again).
update auth.users u set raw_app_meta_data = coalesce(u.raw_app_meta_data, '{}'::jsonb) || '{"role": "admin2"}'::jsonb
 where lower(u.email) in (select email from second_admins);

-- A Google account's name comes with it; its own name (set on the site) wins.
create or replace function own_display_name(u uuid) returns text
language sql stable security definer set search_path = public, auth as $$
  select nullif(left(btrim(coalesce(nullif(btrim(raw_user_meta_data ->> 'display_name'), ''), raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name', '')), 40), '')
    from auth.users where id = u;
$$;
revoke all on function own_display_name(uuid) from public, anon, authenticated;

-- Check: the second admin's accounts (the password one and/or the Google one).
select email, raw_app_meta_data ->> 'role' as role, email_confirmed_at is not null as confirmed
from auth.users where raw_app_meta_data ->> 'role' = 'admin2' or email = 'admin2@tdjamaat.internal';
