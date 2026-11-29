-- tdJamaat: chats, December 2026 (2). Run in the Supabase SQL Editor after
-- staff-photos-2026-12.sql. Safe to re-run.
--
-- 1. People to write to: each account under its own name (the sheikh, the
--    icl, the admin as they called themselves), and the old password account
--    of the icl or the sheikh left out once the same role signs in with Google
--    (it would show twice).

create or replace function dm_people() returns table (user_id uuid, name text, house_name text, role text)
language sql stable security definer set search_path = public, auth as $$
  with me as (
    select auth.uid() as uid, jwt_role() as r, coalesce(current_house_id(), member_house_id()) as h
  ), staff as (
    select u.id, u.email, u.raw_app_meta_data ->> 'role' as role, nullif(u.raw_app_meta_data ->> 'house_id', '')::uuid as house_id
      from auth.users u
     where u.raw_app_meta_data ->> 'role' in ('admin', 'leader', 'inspector', 'admin2')
  ), people as (
    select a.user_id, m.name, hs.name as house_name, 'member'::text as role, m.house_id
      from member_accounts a join members m on m.id = a.member_id join houses hs on hs.id = m.house_id
     where a.user_id is not null and coalesce(m.active, true)
    union all
    select s.id,
           coalesce(own_display_name(s.id), case s.role when 'admin' then 'Админ' when 'inspector' then 'icl' when 'admin2' then 'Шейх' else 'Капитан' end),
           hs.name, s.role, hs.id
      from staff s left join houses hs on hs.id = s.house_id
     where not (s.role in ('inspector', 'admin2') and s.email like '%@tdjamaat.internal'
                and exists (select 1 from staff o where o.role = s.role and o.email not like '%@tdjamaat.internal'))
  )
  select p.user_id, p.name, p.house_name, p.role
    from people p, me
   where me.uid is not null and p.user_id <> me.uid
     and (is_admin() or me.r in ('leader', 'inspector', 'admin2') or (me.r = 'member' and me.h is not null));
$$;
revoke all on function dm_people() from public, anon;
grant execute on function dm_people() to authenticated;

select count(*) as people_to_write_to from dm_people();
