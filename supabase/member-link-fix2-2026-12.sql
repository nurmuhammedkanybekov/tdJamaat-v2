create or replace function account_confirmed(uid uuid) returns boolean
language sql stable security definer set search_path = public, auth as $fn$
  select exists (select 1 from auth.users u where u.id = uid and u.email_confirmed_at is not null)
      or exists (select 1 from auth.identities i where i.user_id = uid and i.provider = 'google');
$fn$;
revoke all on function account_confirmed(uuid) from public, anon;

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
     and (a.user_id is null or a.user_id = uid or not exists (select 1 from auth.users x where x.id = a.user_id))
   order by a.created_at desc
   limit 1;
  if target is not null then
    update member_accounts set user_id = null, linked_at = null where user_id = uid and member_id <> target;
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

create or replace function prepare_member_account() returns trigger
language plpgsql security definer set search_path = public, auth as $fn$
declare
  found_uid uuid;
begin
  new.email := lower(btrim(new.email));
  if tg_op = 'INSERT' or new.email is distinct from old.email then
    new.user_id := null;
    new.linked_at := null;
    select u.id into found_uid
      from auth.users u
     where norm_email(u.email) = norm_email(new.email)
       and coalesce(u.raw_app_meta_data ->> 'role', '') = ''
       and account_confirmed(u.id)
     order by u.last_sign_in_at desc nulls last
     limit 1;
    if found_uid is not null then
      update member_accounts set user_id = null, linked_at = null where user_id = found_uid and member_id <> new.member_id;
      new.user_id := found_uid;
      new.linked_at := now();
    end if;
  end if;
  new.created_by_role := coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'database');
  return new;
end;
$fn$;

drop trigger if exists prepare_member_account on member_accounts;
create trigger prepare_member_account before insert or update of email, member_id on member_accounts
  for each row execute function prepare_member_account();

create or replace function member_account_states() returns table (member_id uuid, state text)
language sql stable security definer set search_path = public, auth as $fn$
  select a.member_id,
         case when u.id is null then 'no-account'
              when coalesce(u.raw_app_meta_data ->> 'role', '') <> '' then 'staff'
              when not account_confirmed(u.id) then 'unconfirmed'
              else 'ready' end
    from member_accounts a
    left join lateral (select u.* from auth.users u
                        where norm_email(u.email) = norm_email(a.email)
                        order by u.last_sign_in_at desc nulls last
                        limit 1) u on true
   where a.user_id is null
     and (is_admin() or is_my_member(a.member_id));
$fn$;
revoke all on function member_account_states() from public, anon;
grant execute on function member_account_states() to authenticated;

drop table if exists pick;
create temp table pick as
  select distinct on (u.id) u.id as uid, a.member_id
    from member_accounts a
    join auth.users u on norm_email(u.email) = norm_email(a.email)
   where coalesce(u.raw_app_meta_data ->> 'role', '') = ''
     and account_confirmed(u.id)
   order by u.id, a.created_at desc;

update member_accounts a set user_id = null, linked_at = null
  from pick p where a.user_id = p.uid and a.member_id <> p.member_id;

update member_accounts a
   set user_id = p.uid, linked_at = coalesce(a.linked_at, now())
  from pick p
 where a.member_id = p.member_id
   and a.user_id is distinct from p.uid;

select m.name as member, a.email as saved_address,
       case when a.user_id is not null then 'linked'
            when not exists (select 1 from auth.users u where norm_email(u.email) = norm_email(a.email))
              then 'has not signed in with this address yet'
            else 'signed in, but not with Google and the address is unconfirmed: ask them to sign in with Google once'
       end as state
  from member_accounts a join members m on m.id = a.member_id
 order by (a.user_id is null) desc, m.name;
