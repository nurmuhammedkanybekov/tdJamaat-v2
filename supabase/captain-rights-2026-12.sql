-- Captains with their own account: the parts of captain-person-2026-12.sql
-- that never reached the database (my_captain() was missing, so the app took
-- every captain on their own Gmail for a member). Only these four; the newer
-- linking (captain-gmail-2026-12.sql) stays as it is.
-- Run in the Supabase SQL Editor (new query, nothing highlighted).

create or replace function current_house_id() returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    case when auth.jwt() -> 'app_metadata' ->> 'role' = 'leader'
         then nullif(auth.jwt() -> 'app_metadata' ->> 'house_id', '')::uuid end,
    person_captain_house());
$$;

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

create or replace function my_captain() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when h.id is null then null else jsonb_build_object('house_id', h.id, 'house_name', h.name) end
    from (select person_captain_house() as hid) x
    left join houses h on h.id = x.hid;
$$;
revoke all on function my_captain() from public, anon;
grant execute on function my_captain() to authenticated;

select 'ok' as captains;
