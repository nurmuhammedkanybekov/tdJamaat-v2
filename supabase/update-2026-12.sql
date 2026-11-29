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

-- ---------------------------------------------------------------- the Imam
-- A login for the jamaat's main Imam: imam@tdjamaat.internal, role 'imam'.
-- The Imam sees everything the admin sees (every house's results, Тазалык,
-- plans, photos, the jamaat's chats including the captains' room), writes
-- in those chats and posts Жамааттан кабар, and changes nothing else: no
-- results, accounts, seasons or settings. House chats stay the houses' own.
--
-- First create the account (no password ever goes into this file):
--   Supabase → Authentication → Users → Add user → Create new user
--     Email: imam@tdjamaat.internal · Password: the Imam's password · [x] Auto Confirm User
-- then run this file (it gives that account the role).

update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "imam"}'::jsonb
where email = 'imam@tdjamaat.internal';

create or replace function is_imam() returns boolean
language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'imam', false);
$$;

-- Seeing results (and everything read the same way): now also the Imam.
create or replace function can_view_results() returns boolean
language sql stable as $$
  select is_admin() or is_imam() or current_house_id() is not null;
$$;

-- The jamaat's chats: the Imam is in the jamaat's room and the captains' room.
create or replace function can_read_room(r text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case c.audience
      when 'all'    then is_admin() or jwt_role() in ('leader', 'inspector', 'imam') or member_house_id() is not null
      when 'staff'  then is_admin() or jwt_role() in ('leader', 'inspector', 'imam')
      when 'custom' then c.created_by = auth.uid()
                      or exists (select 1 from chat_room_members m where m.room = c.id and m.user_id = auth.uid())
      else false
    end
    from chat_rooms c where c.id = r), false);
$$;

-- The Imam writes as the Imam (no house, no person), like the admin.
create or replace function prepare_jamaat_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  new.created_at := now();
  new.body := btrim(new.body);
  new.author_role := jwt_role();
  if new.author_role in ('admin', 'inspector', 'imam') then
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
  new.author_name := (select x.name from members x where x.id = new.member_id);
  new.house_name := (select h.name from houses h where h.id = new.house_id);
  return new;
end;
$$;

-- The Imam makes groups, like the admin and the captains.
create or replace function can_make_group() returns boolean
language sql stable as $$ select is_admin() or jwt_role() in ('leader', 'imam'); $$;

-- Private messages: the Imam can be written to, and writes to anyone.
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
           case u.raw_app_meta_data ->> 'role' when 'admin' then 'Админ' when 'inspector' then 'CL' when 'imam' then 'Имам' else 'Капитан' end,
           hs.name, u.raw_app_meta_data ->> 'role', hs.id
      from auth.users u left join houses hs on hs.id = nullif(u.raw_app_meta_data ->> 'house_id', '')::uuid
     where u.raw_app_meta_data ->> 'role' in ('admin', 'leader', 'inspector', 'imam')
  )
  select p.user_id, p.name, p.house_name, p.role
    from people p, me
   where me.uid is not null and p.user_id <> me.uid
     and (is_admin() or me.r in ('leader', 'inspector', 'imam') or (me.r = 'member' and me.h is not null));
$$;
revoke all on function dm_people() from public, anon;
grant execute on function dm_people() to authenticated;

-- Жамааттан кабар: the admin and the Imam post it.
drop policy if exists "admin writes announcements" on announcements;
create policy "admin writes announcements" on announcements for all to authenticated
  using (is_admin() or is_imam()) with check (is_admin() or is_imam());

notify pgrst, 'reload schema';

-- Check: the Imam's account (one row with role imam once it is created).
select email, raw_app_meta_data ->> 'role' as role, email_confirmed_at is not null as confirmed
from auth.users where email = 'imam@tdjamaat.internal';
