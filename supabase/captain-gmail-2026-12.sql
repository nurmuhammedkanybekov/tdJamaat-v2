create or replace function link_member_account() returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare
  uid uuid := auth.uid();
  addr text;
  target uuid;
  rec record;
begin
  if uid is null or coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> '' then
    return null;
  end if;
  select u.email into addr from auth.users u where u.id = uid;
  if addr is null or not account_confirmed(uid) then
    return null;
  end if;
  select a.member_id into target
    from member_accounts a
   where norm_email(a.email) = norm_email(addr)
   order by a.created_at desc
   limit 1;
  if target is not null then
    update member_accounts set user_id = null, linked_at = null where user_id = uid and member_id <> target;
    update member_accounts set user_id = uid, linked_at = now()
     where member_id = target and user_id is distinct from uid;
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

create or replace function person_captain_house() returns uuid
language sql stable security definer set search_path = public, auth as $$
  select m.house_id
    from member_accounts a
    join members m on m.id = a.member_id
   where coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = ''
     and m.role = 'imam'
     and coalesce(m.active, true)
     and (a.user_id = auth.uid()
          or (account_confirmed(auth.uid())
              and norm_email(a.email) = (select norm_email(u.email) from auth.users u where u.id = auth.uid())))
   order by m.display_order, m.created_at
   limit 1;
$$;
revoke all on function person_captain_house() from public, anon;
grant execute on function person_captain_house() to authenticated;

select h.name as house, m.name as captain, a.email,
       case when a.email is null then 'no address in the roster'
            when exists (select 1 from auth.users u where norm_email(u.email) = norm_email(a.email)) then 'ok'
            else 'not signed in yet' end as state
  from members m
  join houses h on h.id = m.house_id
  left join member_accounts a on a.member_id = m.id
 where m.role = 'imam' and coalesce(m.active, true)
 order by h.name;
