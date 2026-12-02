-- Chats, December 2026 (run after login-2026-12.sql).
--
-- 1. One "Капитан" per house in the list of people to write to. A house had
--    two leader accounts (the old password one and a newer email one) and
--    both read "Капитан". Now each house shows one: the account that signed
--    in last, named after the house's captain ("Абдулазим", role Капитан).
-- (Photos in the chats were left out: on the free plan they would use up
--    the storage and the downloads quickly. The chats stay text.)

create or replace function dm_people() returns table (user_id uuid, name text, house_name text, role text)
language sql stable security definer set search_path = public, auth as $$
  with me as (
    select auth.uid() as uid, jwt_role() as r, coalesce(current_house_id(), member_house_id()) as h
  ), staff as (
    select u.id, u.email, u.raw_app_meta_data ->> 'role' as role, nullif(u.raw_app_meta_data ->> 'house_id', '')::uuid as house_id,
           u.last_sign_in_at, u.created_at
      from auth.users u
     where u.raw_app_meta_data ->> 'role' in ('admin', 'leader', 'inspector', 'admin2')
  ), leaders as (
    -- one per house: the account that signed in last
    select distinct on (s.house_id) s.id, s.house_id
      from staff s where s.role = 'leader' and s.house_id is not null
     order by s.house_id, s.last_sign_in_at desc nulls last, s.created_at desc
  ), people as (
    select a.user_id, m.name, hs.name as house_name, 'member'::text as role, m.house_id
      from member_accounts a join members m on m.id = a.member_id join houses hs on hs.id = m.house_id
     where a.user_id is not null and coalesce(m.active, true)
    union all
    select l.id,
           coalesce(own_display_name(l.id),
                    (select m.name from members m where m.house_id = l.house_id and m.role = 'imam' and coalesce(m.active, true) order by m.display_order limit 1),
                    'Капитан'),
           hs.name, 'leader', hs.id
      from leaders l join houses hs on hs.id = l.house_id
    union all
    select s.id,
           coalesce(own_display_name(s.id), case s.role when 'admin' then 'Админ' when 'inspector' then 'icl' else 'Байке' end),
           null, s.role, null
      from staff s
     where s.role in ('admin', 'inspector', 'admin2')
       and not (s.role in ('inspector', 'admin2') and s.email like '%@tdjamaat.internal'
                and exists (select 1 from staff o where o.role = s.role and o.email not like '%@tdjamaat.internal'))
  )
  select p.user_id, p.name, p.house_name, p.role
    from people p, me
   where me.uid is not null and p.user_id <> me.uid
     and (is_admin() or me.r in ('leader', 'inspector', 'admin2') or (me.r = 'member' and me.h is not null));
$$;
revoke all on function dm_people() from public, anon;
grant execute on function dm_people() to authenticated;

notify pgrst, 'reload schema';

-- Check: leader accounts per house (the list shows only the newest of each).
select hs.name, count(*) as leader_accounts from auth.users u join houses hs on hs.id::text = u.raw_app_meta_data ->> 'house_id'
 where u.raw_app_meta_data ->> 'role' = 'leader' group by 1 order by 1;
