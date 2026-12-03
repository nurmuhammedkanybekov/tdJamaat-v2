-- tdJamaat: the Тазалык inspector (icl) signs in with Google.
--
-- Run once in the Supabase SQL Editor, after update-2026-12.sql. Then add
-- his address here in the SQL Editor (never in a file: the repository is
-- public):
--   insert into inspector_emails (email) values ('his.address@gmail.com');
-- Whoever signs in with Google using an address on the list is the icl at
-- once: the same screen as the inspector's password account (rating every
-- house's Тазалык, the chats), nothing more. To hand it to someone else:
-- delete the old address, insert the new one. The inspector@tdjamaat.internal
-- password account keeps working as before. Safe to re-run.

create table if not exists inspector_emails (email text primary key check (email = lower(btrim(email))));
alter table inspector_emails enable row level security;
revoke all on inspector_emails from anon, authenticated;

create or replace function give_inspector() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if exists (select 1 from public.inspector_emails i where i.email = lower(btrim(new.email))) then
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) || '{"role": "inspector"}'::jsonb;
  elsif new.raw_app_meta_data ->> 'role' = 'inspector' and coalesce(new.email, '') not like '%@tdjamaat.internal' then
    -- taken off the list: back to an ordinary personal account
    new.raw_app_meta_data := new.raw_app_meta_data - 'role';
  end if;
  return new;
end;
$$;
revoke all on function give_inspector() from public, anon, authenticated;
drop trigger if exists give_inspector on auth.users;
create trigger give_inspector before insert or update on auth.users
  for each row execute function give_inspector();

-- Accounts already signed in with a listed address get the role now
-- (run this file again after changing the list, or just sign in again).
update auth.users u set raw_app_meta_data = coalesce(u.raw_app_meta_data, '{}'::jsonb) || '{"role": "inspector"}'::jsonb
 where lower(u.email) in (select email from inspector_emails);

-- Check: the inspector's accounts (the password one and/or the Google one).
select email, raw_app_meta_data ->> 'role' as role
from auth.users where raw_app_meta_data ->> 'role' = 'inspector' or email = 'inspector@tdjamaat.internal';

-- The inspector is called icl now: the two standing chats say so too.
update chat_rooms set about = regexp_replace(about, '\m(I?CL)\M', 'icl', 'g')
 where id in ('all', 'staff') and about ~ '\m(I?CL)\M';
