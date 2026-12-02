-- Login, December 2026 (run after chat-2026-12.sql).
--
-- 1. A short login ("admin", "icl", "sheikh", a house's name) keeps working
--    after the account's email was changed to a real one. The sign-in page
--    asks staff_email(login, password): only when the password is right does
--    it answer with the account's current email, so nobody learns an address
--    by guessing a login. Wrong guesses are counted: ten in fifteen minutes
--    for one login, and it stops answering for a while.
-- 2. Ordinary people may now create an account with an email and a password
--    (not only Google). The roles that are handed out by address (the second
--    admin, the icl) are given only once that address is confirmed, so nobody
--    can claim a role by typing someone else's email.

create table if not exists login_attempts (
  login text not null,
  at timestamptz not null default now()
);
create index if not exists login_attempts_login_at on login_attempts (login, at desc);
alter table login_attempts enable row level security;
revoke all on login_attempts from anon, authenticated;

create extension if not exists pgcrypto with schema extensions;

create or replace function staff_email(p_login text, p_password text) returns text
language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  k text := lower(regexp_replace(coalesce(p_login, ''), '\s+', '', 'g'));
  want_role text;
  want_house uuid;
  found text;
begin
  if k = '' or coalesce(p_password, '') = '' then return null; end if;
  if (select count(*) from login_attempts a where a.login = k and a.at > now() - interval '15 minutes') >= 10 then
    raise exception 'too many attempts' using errcode = 'P0001';
  end if;
  if k in ('admin', 'админ') then want_role := 'admin';
  elsif k in ('icl', 'cl', 'inspector', 'тазалык') then want_role := 'inspector';
  elsif k in ('sheikh', 'шейх', 'admin2') then want_role := 'admin2';
  else
    select h.id into want_house from houses h
     where lower(h.slug) = k or lower(regexp_replace(h.name, '\s+', '', 'g')) = k limit 1;
    if want_house is null then return null; end if;
    want_role := 'leader';
  end if;
  select u.email into found from auth.users u
   where u.raw_app_meta_data ->> 'role' = want_role
     and (want_house is null or u.raw_app_meta_data ->> 'house_id' = want_house::text)
     and u.encrypted_password is not null and u.encrypted_password <> ''
     and u.encrypted_password = crypt(p_password, u.encrypted_password)
   limit 1;
  if found is null then
    insert into login_attempts (login) values (k);
    delete from login_attempts where at < now() - interval '1 day';
  end if;
  return found;
end;
$$;
revoke all on function staff_email(text, text) from public;
grant execute on function staff_email(text, text) to anon, authenticated;

-- Roles by address: only for a confirmed address.
create or replace function give_second_admin() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if new.email_confirmed_at is not null and exists (select 1 from public.second_admins a where a.email = lower(btrim(new.email))) then
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) || '{"role": "admin2"}'::jsonb;
  elsif new.raw_app_meta_data ->> 'role' = 'admin2' and coalesce(new.email, '') not like '%@tdjamaat.internal'
        and not (new.email_confirmed_at is not null and exists (select 1 from public.second_admins a where a.email = lower(btrim(new.email)))) then
    new.raw_app_meta_data := new.raw_app_meta_data - 'role';
  end if;
  return new;
end;
$$;

create or replace function give_inspector() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if new.email_confirmed_at is not null and exists (select 1 from public.inspector_emails i where i.email = lower(btrim(new.email))) then
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) || '{"role": "inspector"}'::jsonb;
  elsif new.raw_app_meta_data ->> 'role' = 'inspector' and coalesce(new.email, '') not like '%@tdjamaat.internal'
        and not (new.email_confirmed_at is not null and exists (select 1 from public.inspector_emails i where i.email = lower(btrim(new.email)))) then
    new.raw_app_meta_data := new.raw_app_meta_data - 'role';
  end if;
  return new;
end;
$$;

-- 3. A personal account may be a Google one or an email one: both keep their
--    own store (zikr, Quran, calendar…) and may delete themselves. Only that
--    person can read their store (and the admin through the database).
create or replace function is_personal_google() returns boolean
language sql stable as $$
  select auth.uid() is not null
     and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = ''
     and auth.jwt() -> 'app_metadata' ->> 'provider' in ('google', 'email');
$$;

-- 4. Room to grow: one person's calendar (with their notes) may take up to
--    1 MB instead of 256 KB.
alter table user_store drop constraint if exists user_store_value_check;
alter table user_store add constraint user_store_value_check check (pg_column_size(value) <= 1048576);

-- Check: who has which role, and whether the password login can find them.
select email, raw_app_meta_data ->> 'role' as role, email_confirmed_at is not null as confirmed,
       encrypted_password is not null and encrypted_password <> '' as has_password
  from auth.users where raw_app_meta_data ? 'role' order by 2, 1;
