-- One person, one record — whichever way they sign in (2026-12).
--
-- What went wrong: a person who signed in another way (Google instead of a
-- password, or the other way round) got a second account. Their saved data
-- (dhikr, Quran, calendar…) stayed with the first, the camp asked them to
-- register again and showed them twice. Staff logins (admin, captains) were
-- not allowed to save their own data at all, so signing out lost it.
--
-- 1. Every account may keep its own data (staff too).
-- 2. my_earlier_store(): the saved data of one's other accounts (same email,
--    or linked to the same member before); the app merges it in once.
-- 3. The camp counts a person once: the board adds up all their accounts;
--    camp_me() tells the app one's place, and lets a new login of someone
--    already registered in without asking again.
--
-- Run in the Supabase SQL Editor (new query, nothing highlighted). Safe to
-- run more than once.

-- ---------------------------------------------------------------- 1. data
drop policy if exists "own store" on user_store;
create policy "own store" on user_store for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------- 2. earlier accounts
-- The other accounts of the person signed in: the same address, or an
-- account that was linked to the same member (seen in the camp's list).
create or replace function my_other_accounts() returns setof uuid
language sql stable security definer set search_path = public, auth as $fn$
  with me as (
    select u.id, norm_email(u.email) as mail,
           (select a.member_id from member_accounts a where a.user_id = u.id) as member
      from auth.users u where u.id = auth.uid())
  select distinct x.id from (
    select u.id from auth.users u, me where me.mail is not null and norm_email(u.email) = me.mail
    union
    select p.user_id from camp_people p, me where me.member is not null and p.member_id = me.member
  ) x, me
  where x.id <> me.id;
$fn$;
revoke all on function my_other_accounts() from public, anon, authenticated;

create or replace function my_earlier_store() returns table (key text, value jsonb, updated_at timestamptz)
language sql stable security definer set search_path = public as $fn$
  select s.key, s.value, s.updated_at
    from user_store s
   where s.user_id in (select my_other_accounts())
   order by s.updated_at;
$fn$;
revoke all on function my_earlier_store() from public, anon;
grant execute on function my_earlier_store() to authenticated;

-- ---------------------------------------------------------------- 3. the camp
-- The board: one row per person (a member with two logins is one person).
drop function if exists camp_board(uuid);
create function camp_board(p_camp uuid)
returns table (user_id uuid, member_id uuid, name text, house_name text, guest boolean, totals jsonb, last_at timestamptz)
language sql stable security definer set search_path = public as $fn$
  with people as (
    select p.*, coalesce(p.member_id::text, p.user_id::text) as who
      from camp_people p
     where p.camp_id = p_camp and p.status = 'in'),
  g as (
    select who,
           case when bool_or(user_id = auth.uid()) then auth.uid()
                else (array_agg(user_id order by asked_at))[1] end as user_id,
           (array_agg(member_id))[1] as member_id,
           (array_agg(name order by asked_at))[1] as name,
           (array_agg(house_id order by asked_at desc))[1] as house_id,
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

-- One's place in a camp. A member already in under another login is let in
-- with this one too (no second invitation, one row on the board).
create or replace function camp_me(p_camp uuid) returns text
language plpgsql security definer set search_path = public as $fn$
declare
  uid uuid := auth.uid();
  st text;
  mid uuid;
begin
  if uid is null then return 'out'; end if;
  select p.status into st from camp_people p where p.camp_id = p_camp and p.user_id = uid;
  if st is not null then return st; end if;
  select a.member_id into mid from member_accounts a where a.user_id = uid;
  if mid is not null and exists (select 1 from camp_people p where p.camp_id = p_camp and p.member_id = mid and p.status = 'in') then
    insert into camp_people (camp_id, user_id, name) values (p_camp, uid, '-') on conflict do nothing;
    select p.status into st from camp_people p where p.camp_id = p_camp and p.user_id = uid;
  end if;
  return coalesce(st, 'out');
end;
$fn$;
revoke all on function camp_me(uuid) from public, anon;
grant execute on function camp_me(uuid) to authenticated;

-- One person's entries in a camp, all their logins together (their own, or
-- for the admin and their captain).
create or replace function camp_person_log(p_camp uuid, p_user uuid)
returns table (id bigint, kind text, amount int, source text, note text, at timestamptz)
language sql stable security definer set search_path = public as $fn$
  with who as (
    select coalesce(p.member_id::text, p.user_id::text) as k from camp_people p
     where p.camp_id = p_camp and p.user_id = p_user)
  select l.id, l.kind, l.amount, l.source, l.note, l.at
    from camp_log l
   where l.camp_id = p_camp
     and l.user_id in (select p.user_id from camp_people p, who
                        where p.camp_id = p_camp and coalesce(p.member_id::text, p.user_id::text) = who.k)
     and (p_user = auth.uid() or camp_can_correct(p_camp, p_user)
          or exists (select 1 from camp_people me, who where me.camp_id = p_camp and me.user_id = auth.uid()
                      and coalesce(me.member_id::text, me.user_id::text) = who.k))
   order by l.at desc
   limit 300;
$fn$;
revoke all on function camp_person_log(uuid, uuid) from public, anon;
grant execute on function camp_person_log(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------- check
-- People in a camp with more than one login (now shown once on the board).
select c.name as camp, p.name, count(*) as logins
  from camp_people p join camps c on c.id = p.camp_id
 where p.member_id is not null
 group by c.name, p.name, p.member_id
having count(*) > 1;
