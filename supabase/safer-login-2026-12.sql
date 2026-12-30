-- Safer sign-in. Run once in the Supabase SQL editor. It changes no data and can be run again without harm.
-- 1. Sign-in tries are counted per account.
-- 2. A house password set by the admin is hashed as strongly as every other password.
-- 3. Wrong tries are kept for 30 days (only the account and the time, never the password), and the admin can look at them.

CREATE OR REPLACE FUNCTION public.staff_email(p_login text, p_password text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions'
AS $function$
declare
  k text := lower(regexp_replace(coalesce(p_login, ''), '\s+', '', 'g'));
  want_role text;
  want_house uuid;
  found text;
  account text;
begin
  if k = '' or coalesce(p_password, '') = '' then return null; end if;
  if k in ('admin', 'админ') then want_role := 'admin';
  elsif k in ('icl', 'cl', 'inspector', 'тазалык') then want_role := 'inspector';
  elsif k in ('sheikh', 'шейх', 'admin2') then want_role := 'admin2';
  else
    select h.id into want_house from houses h
     where lower(h.slug) = k or lower(regexp_replace(h.name, '\s+', '', 'g')) = k limit 1;
    if want_house is null then return null; end if;
    want_role := 'leader';
  end if;
  -- one account has one count, whatever name was typed, and guesses wait for each other
  account := coalesce(want_house::text, want_role);
  perform pg_advisory_xact_lock(hashtextextended('staff_email:' || account, 0));
  if (select count(*) from login_attempts a where a.login = account and a.at > now() - interval '15 minutes') >= 10 then
    raise exception 'too many attempts' using errcode = 'P0001';
  end if;
  select u.email into found from auth.users u
   where u.raw_app_meta_data ->> 'role' = want_role
     and (want_house is null or u.raw_app_meta_data ->> 'house_id' = want_house::text)
     and u.encrypted_password is not null and u.encrypted_password <> ''
     and u.encrypted_password = crypt(p_password, u.encrypted_password)
   limit 1;
  if found is null then
    insert into login_attempts (login) values (account);
    delete from login_attempts where at < now() - interval '30 days';
  end if;
  return found;
end;
$function$;

revoke all on function staff_email(text, text) from public;
grant execute on function staff_email(text, text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.hand_over_house(p_house uuid, p_password text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions'
AS $function$
declare
  uid uuid;
  addr text;
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'only the admin' using errcode = '42501';
  end if;
  if length(coalesce(p_password, '')) < 8 then
    raise exception 'password too short' using errcode = 'P0001';
  end if;
  select lower(h.slug) || '@tdjamaat.internal' into addr from houses h where h.id = p_house;
  if addr is null then
    raise exception 'no such house' using errcode = 'P0001';
  end if;
  select u.id into uid from auth.users u
   where u.raw_app_meta_data ->> 'role' = 'leader' and u.raw_app_meta_data ->> 'house_id' = p_house::text
   order by u.created_at
   limit 1;
  if uid is null then
    raise exception 'this house has no login yet' using errcode = 'P0001';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = addr and u.id <> uid) then
    raise exception 'the house address is used by another account' using errcode = 'P0001';
  end if;
  update auth.users
     set email = addr,
         encrypted_password = crypt(p_password, gen_salt('bf', 10)),
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         recovery_token = '',
         updated_at = now()
   where id = uid;
  update auth.identities
     set identity_data = coalesce(identity_data, '{}'::jsonb) || jsonb_build_object('email', addr),
         updated_at = now()
   where user_id = uid and provider = 'email';
  delete from auth.sessions where user_id = uid;
  if to_regclass('auth.one_time_tokens') is not null then
    execute 'delete from auth.one_time_tokens where user_id = $1' using uid;
  end if;
  return addr;
end;
$function$;

revoke all on function hand_over_house(uuid, text) from public, anon;
grant execute on function hand_over_house(uuid, text) to authenticated;

create or replace function wrong_logins() returns table(account text, tries bigint, last_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'only the admin' using errcode = '42501'; end if;
  return query
    select coalesce(h.name, a.login), count(*), max(a.at)
      from login_attempts a left join houses h on h.id::text = a.login
     where a.at > now() - interval '30 days'
     group by 1 order by 3 desc;
end;
$$;
revoke all on function wrong_logins() from public, anon;
grant execute on function wrong_logins() to authenticated;

-- What this file did
select 'sign-in is safer' as result,
       position('pg_advisory_xact_lock' in pg_get_functiondef('staff_email(text,text)'::regprocedure)) > 0 as guesses_counted,
       position('gen_salt(''bf'', 10)' in pg_get_functiondef('hand_over_house(uuid,text)'::regprocedure)) > 0 as strong_hash;
