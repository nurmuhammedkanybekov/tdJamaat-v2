-- The camp: one person once, members as members (2026-12).
-- A person with two logins showed twice, and a member whose login was not
-- yet tied to the roster joined as a guest. Now a person is known by their
-- member, else by their email address; the saved entries are put right.
-- Run in the Supabase SQL Editor (new query, nothing highlighted).

-- Who a camp row belongs to: the member, else the address, else the login.
create or replace function camp_person_key(p_user uuid, p_member uuid) returns text
language sql stable security definer set search_path = public, auth as $fn$
  select coalesce(p_member::text,
                  (select 'mail:' || norm_email(u.email) from auth.users u where u.id = p_user and u.email is not null),
                  p_user::text);
$fn$;
revoke all on function camp_person_key(uuid, uuid) from public, anon, authenticated;

-- The member of a login: tied to it, written in the roster with its address,
-- or (a house's shared login) the house's captain.
create or replace function member_of_login(p_user uuid) returns uuid
language sql stable security definer set search_path = public, auth as $fn$
  select coalesce(
    (select a.member_id from member_accounts a join members m on m.id = a.member_id
      where a.user_id = p_user and coalesce(m.active, true) limit 1),
    (select a.member_id from member_accounts a join members m on m.id = a.member_id, auth.users u
      where u.id = p_user and account_confirmed(u.id) and norm_email(a.email) = norm_email(u.email)
        and coalesce(m.active, true)
      order by a.created_at desc limit 1),
    -- a house's shared login stands for that house's captain in the roster
    (select m.id from auth.users u join members m
        on m.house_id = nullif(u.raw_app_meta_data ->> 'house_id', '')::uuid
      where u.id = p_user and u.raw_app_meta_data ->> 'role' = 'leader'
        and m.role = 'imam' and coalesce(m.active, true)
      order by m.display_order, m.created_at limit 1));
$fn$;
revoke all on function member_of_login(uuid) from public, anon, authenticated;

create or replace function prepare_camp_person() returns trigger
language plpgsql security definer set search_path = public as $fn$
declare m record;
begin
  if tg_op = 'INSERT' then
    if new.user_id is distinct from auth.uid() and not is_admin() then
      raise exception 'one joins for oneself';
    end if;
    select mm.id, mm.name, mm.house_id into m from members mm where mm.id = member_of_login(new.user_id);
    new.asked_at := now();
    if m.id is not null then
      new.member_id := m.id; new.house_id := m.house_id; new.name := m.name;
      new.status := 'in'; new.decided_at := now();
    else
      new.member_id := null; new.house_id := null;
      new.name := coalesce(camp_guest_name(new.user_id, new.name), '-');
      -- A guest already let in with another login of the same address is in.
      if is_admin() or exists (select 1 from camp_people p where p.camp_id = new.camp_id and p.status = 'in'
                                 and camp_person_key(p.user_id, p.member_id) = camp_person_key(new.user_id, null)) then
        new.status := 'in'; new.decided_at := now();
      else
        new.status := 'asked'; new.decided_at := null;
      end if;
    end if;
  else
    if not is_admin() then raise exception 'only the admin decides'; end if;
    new.camp_id := old.camp_id; new.user_id := old.user_id;
    new.member_id := old.member_id; new.house_id := old.house_id;
    new.asked_at := old.asked_at;
    if new.status is distinct from old.status then new.decided_at := now(); end if;
  end if;
  return new;
end;
$fn$;

-- The saved rows: a member who joined as a guest becomes the member.
alter table camp_people disable trigger camp_people_prepare;
update camp_people p
   set member_id = m.id, house_id = m.house_id, name = m.name
  from members m
 where p.member_id is null and m.id = member_of_login(p.user_id);
alter table camp_people enable trigger camp_people_prepare;

-- The board: one row per person.
drop function if exists camp_board(uuid);
create function camp_board(p_camp uuid)
returns table (user_id uuid, member_id uuid, name text, house_name text, guest boolean, totals jsonb, last_at timestamptz)
language sql stable security definer set search_path = public as $fn$
  with people as (
    select p.*, camp_person_key(p.user_id, p.member_id) as who
      from camp_people p where p.camp_id = p_camp and p.status = 'in'),
  g as (
    select who,
           case when bool_or(user_id = auth.uid()) then auth.uid()
                else (array_agg(user_id order by asked_at))[1] end as user_id,
           (array_agg(member_id) filter (where member_id is not null))[1] as member_id,
           (array_agg(name order by asked_at))[1] as name,
           (array_agg(house_id order by asked_at desc) filter (where house_id is not null))[1] as house_id,
           array_agg(user_id) as uids
      from people group by who)
  select g.user_id, g.member_id, g.name, h.name, g.member_id is null,
         coalesce((select jsonb_object_agg(k.kind, greatest(k.n, 0))
                     from (select l.kind, sum(l.amount) as n from camp_log l
                            where l.camp_id = p_camp and l.user_id = any(g.uids) group by l.kind) k), '{}'::jsonb),
         (select max(l.at) from camp_log l where l.camp_id = p_camp and l.user_id = any(g.uids))
    from g left join houses h on h.id = g.house_id
   where camp_can_see(p_camp);
$fn$;
revoke all on function camp_board(uuid) from public, anon;
grant execute on function camp_board(uuid) to authenticated;

-- One's place: a second login of someone already in is in too.
create or replace function camp_me(p_camp uuid) returns text
language plpgsql security definer set search_path = public as $fn$
declare uid uuid := auth.uid(); st text; me text;
begin
  if uid is null then return 'out'; end if;
  select p.status into st from camp_people p where p.camp_id = p_camp and p.user_id = uid;
  if st is not null then return st; end if;
  me := camp_person_key(uid, member_of_login(uid));
  if exists (select 1 from camp_people p where p.camp_id = p_camp and p.status = 'in'
              and camp_person_key(p.user_id, p.member_id) = me) then
    insert into camp_people (camp_id, user_id, name) values (p_camp, uid, '-') on conflict do nothing;
    select p.status into st from camp_people p where p.camp_id = p_camp and p.user_id = uid;
  end if;
  return coalesce(st, 'out');
end;
$fn$;
revoke all on function camp_me(uuid) from public, anon;
grant execute on function camp_me(uuid) to authenticated;

-- One person's entries, all their logins together.
create or replace function camp_person_log(p_camp uuid, p_user uuid)
returns table (id bigint, kind text, amount int, source text, note text, at timestamptz)
language sql stable security definer set search_path = public as $fn$
  with who as (
    select camp_person_key(p.user_id, p.member_id) as k from camp_people p
     where p.camp_id = p_camp and p.user_id = p_user)
  select l.id, l.kind, l.amount, l.source, l.note, l.at
    from camp_log l
   where l.camp_id = p_camp
     and l.user_id in (select p.user_id from camp_people p, who
                        where p.camp_id = p_camp and camp_person_key(p.user_id, p.member_id) = who.k)
     and (p_user = auth.uid() or camp_can_correct(p_camp, p_user)
          or exists (select 1 from camp_people me, who where me.camp_id = p_camp and me.user_id = auth.uid()
                      and camp_person_key(me.user_id, me.member_id) = who.k))
   order by l.at desc limit 300;
$fn$;
revoke all on function camp_person_log(uuid, uuid) from public, anon;
grant execute on function camp_person_log(uuid, uuid) to authenticated;

-- check: everyone on the board once (logins = how many logins they have)
select c.name as camp, coalesce(h.name, 'guest') as house, p.name, count(*) as logins
  from camp_people p join camps c on c.id = p.camp_id left join houses h on h.id = p.house_id
 where p.status = 'in'
 group by c.name, h.name, p.name, camp_person_key(p.user_id, p.member_id)
 order by c.name, house, p.name;
