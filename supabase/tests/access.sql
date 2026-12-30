-- Who may do what. Runs only on an empty throwaway database (see run.sh), never on the real one.
-- Every action is tried by every kind of person and undone at once. Anything that differs from the list below fails the run.
\set ON_ERROR_STOP on
set client_min_messages = warning;

insert into auth.users(id, email, encrypted_password, raw_app_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@test.invalid', crypt('right-test-pw', gen_salt('bf', 6)), '{"role":"admin"}');
insert into auth.users(id, email) values
  ('00000000-0000-0000-0000-0000000000b1', 'guest@test.invalid'),
  ('00000000-0000-0000-0000-0000000000b2', 'member@test.invalid'),
  ('00000000-0000-0000-0000-0000000000b3', 'other@test.invalid');
create table t_ids as select (select id from houses order by name limit 1) as mine, (select id from houses order by name desc limit 1) as other;
insert into auth.users(id, email, encrypted_password, raw_app_meta_data)
  select '00000000-0000-0000-0000-0000000000c1', 'captain@test.invalid', crypt('right-test-pw', gen_salt('bf', 6)), jsonb_build_object('role', 'leader', 'house_id', mine) from t_ids;
insert into members(id, house_id, name, role, active) select '10000000-0000-0000-0000-000000000001', mine, 'Mine', 'member', true from t_ids;
insert into members(id, house_id, name, role, active) select '10000000-0000-0000-0000-000000000002', other, 'Other', 'member', true from t_ids;
insert into member_accounts(member_id, email) values
  ('10000000-0000-0000-0000-000000000001', 'member@test.invalid'), ('10000000-0000-0000-0000-000000000002', 'other@test.invalid');
insert into user_store(user_id, key, value) values ('00000000-0000-0000-0000-0000000000b3', 'zikr', '{"private":1}');
insert into weeks(week_number, start_date, end_date) values (1, '2026-01-08', '2026-01-14'), (2, '2026-01-15', '2026-01-21') on conflict do nothing;
insert into weekly_metrics(member_id, week_number, house_id) select '10000000-0000-0000-0000-000000000002', 1, other from t_ids;
insert into login_attempts(login) values ('someone');
insert into second_admins(email) values ('second@test.invalid') on conflict do nothing;
insert into storage.objects(bucket_id, name) select 'member-photos', other || '/face.jpg' from t_ids;
grant select on t_ids to public;

create table t_who(who text, db_role text, claims jsonb);
insert into t_who
  select 'stranger', 'anon', '{}'::jsonb
  union all select 'guest', 'authenticated', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","email":"guest@test.invalid","app_metadata":{}}'
  union all select 'faker', 'authenticated', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","email":"guest@test.invalid","app_metadata":{},"user_metadata":{"role":"admin"}}'
  union all select 'member', 'authenticated', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated","email":"member@test.invalid","app_metadata":{}}'
  union all select 'captain', 'authenticated', jsonb_build_object('sub', '00000000-0000-0000-0000-0000000000c1', 'role', 'authenticated', 'email', 'captain@test.invalid', 'app_metadata', jsonb_build_object('role', 'leader', 'house_id', mine)) from t_ids
  union all select 'admin', 'authenticated', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","email":"admin@test.invalid","app_metadata":{"role":"admin"}}';

-- allowed = the people for whom it must work. Everyone else must be stopped.
create table t_what(what text, q text, allowed text[]);
insert into t_what values
  ('list houses', 'select 1 from houses', '{stranger,guest,faker,member,captain,admin}'),
  ('list weeks', 'select 1 from weeks', '{stranger,guest,faker,member,captain,admin}'),
  ('read own house people', $q$select 1 from members where id='10000000-0000-0000-0000-000000000001'$q$, '{member,captain,admin}'),
  ('read people of another house', $q$select 1 from members where id='10000000-0000-0000-0000-000000000002'$q$, '{captain,admin}'),
  ('read scores of another house', $q$select 1 from weekly_metrics where member_id='10000000-0000-0000-0000-000000000002'$q$, '{captain,admin}'),
  ('write scores of own house', $q$insert into weekly_metrics(member_id,week_number,house_id) select '10000000-0000-0000-0000-000000000001',1,mine from t_ids$q$, '{captain,admin}'),
  ('write scores of another house', $q$insert into weekly_metrics(member_id,week_number,house_id) select '10000000-0000-0000-0000-000000000002',2,other from t_ids$q$, '{admin}'),
  ('change scores of another house', $q$update weekly_metrics set week_number=week_number where member_id='10000000-0000-0000-0000-000000000002'$q$, '{admin}'),
  ('change a role', $q$update members set role='imam' where id='10000000-0000-0000-0000-000000000001'$q$, '{admin}'),
  ('move to another house', $q$update members set house_id=(select other from t_ids) where id='10000000-0000-0000-0000-000000000001'$q$, '{admin}'),
  ('change a photo in another house', $q$update members set photo_url='x' where id='10000000-0000-0000-0000-000000000002'$q$, '{admin}'),
  ('read a private store', $q$select 1 from user_store where user_id='00000000-0000-0000-0000-0000000000b3'$q$, '{}'),
  ('write a private store', $q$insert into user_store(user_id,key,value) values('00000000-0000-0000-0000-0000000000b3','x','{}')$q$, '{}'),
  ('read emails', $q$select 1 from member_accounts where member_id='10000000-0000-0000-0000-000000000002'$q$, '{admin}'),
  ('take over an account', $q$update member_accounts set email='guest@test.invalid' where member_id='10000000-0000-0000-0000-000000000002'$q$, '{admin}'),
  ('read admin emails', 'select 1 from second_admins', '{}'),
  ('become second admin', $q$insert into second_admins(email) values('guest@test.invalid')$q$, '{}'),
  ('read sign-in tries', 'select 1 from login_attempts', '{}'),
  ('list sign-in tries', 'select * from wrong_logins()', '{admin}'),
  ('read passwords', 'select 1 from auth.users', '{}'),
  ('change a house password', $q$select hand_over_house((select mine from t_ids),'a-long-test-pw')$q$, '{admin}'),
  ('start a season', $q$select start_new_season('x',true)$q$, '{admin}'),
  ('change week dates', $q$select set_week_dates(1,'2026-01-08')$q$, '{admin}'),
  ('delete weeks', 'delete from weeks where week_number=2', '{admin}'),
  ('write an announcement', $q$insert into announcements(body) values('x')$q$, '{admin}'),
  ('read photos of another house', $q$select 1 from storage.objects where bucket_id='member-photos' and name like (select other from t_ids)||'/%'$q$, '{captain,admin}'),
  ('put a photo in the staff folder', $q$insert into storage.objects(bucket_id,name) values('member-photos','staff/00000000-0000-0000-0000-00000000000a/x.jpg')$q$, '{admin}'),
  ('put a photo in another house', $q$insert into storage.objects(bucket_id,name) select 'member-photos', other||'/x.jpg' from t_ids$q$, '{admin}');

create table t_got(who text, what text, ok boolean, note text);
do $$
declare w record; a record; n bigint; worked boolean; msg text; st text;
begin
  for w in select * from t_who loop
    for a in select * from t_what loop
      begin
        perform set_config('request.jwt.claims', w.claims::text, true);
        execute format('set local role %I', w.db_role);
        execute a.q;
        get diagnostics n = row_count;
        raise exception using errcode = 'ZZ999', message = n::text;
      exception
        when sqlstate 'ZZ999' then worked := sqlerrm::bigint > 0; msg := sqlerrm || ' rows';
        when others then
          get stacked diagnostics st = returned_sqlstate;
          worked := false; msg := st || ' ' || left(sqlerrm, 90);
          -- a stop counts only if it is a real refusal, not a mistake in the test
          if st not in ('42501', 'P0001') then msg := 'BROKEN TEST ' || msg; worked := null; end if;
      end;
      reset role;
      insert into t_got values (w.who, a.what, worked, msg);
    end loop;
  end loop;
end $$;

\pset format aligned
\pset tuples_only off
select g.who, g.what, (g.who = any(a.allowed)) as should_work, g.ok as works, g.note
  from t_got g join t_what a using (what) where g.ok is distinct from (g.who = any(a.allowed));
select who, count(*) filter (where ok) as allowed, count(*) filter (where not ok) as stopped from t_got group by who order by who;
do $$ begin
  if exists (select 1 from t_got g join t_what a using (what) where g.ok is distinct from (g.who = any(a.allowed))) then raise exception 'access rules differ from the list'; end if;
  if exists (select 1 from pg_tables where schemaname = 'public' and not rowsecurity and tablename not like 't\_%') then raise exception 'a table has no row security'; end if;
  if exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and prosecdef and not coalesce(proconfig::text, '') like '%search_path%') then raise exception 'a definer function has no fixed search_path'; end if;
end $$;

-- Wrong passwords: one account, one count, whatever name is typed
truncate login_attempts;
do $$
declare l text; i int; let_in int := 0;
begin
  set local role anon;
  foreach l in array array['admin', 'админ', ' ADMIN ', 'Admin'] loop
    for i in 1..12 loop
      begin perform staff_email(l, 'wrong' || i); let_in := let_in + 1; exception when sqlstate 'P0001' then null; end;
    end loop;
  end loop;
  if let_in <> 10 then raise exception 'sign-in limit let % tries through, not 10', let_in; end if;
end $$;
truncate login_attempts;
do $$ begin
  if staff_email('admin', 'right-test-pw') is distinct from 'admin@test.invalid' then raise exception 'the right password does not work'; end if;
end $$;

-- Rights given by email wait until the person has proved the email is theirs
do $$
declare r text;
begin
  insert into auth.users(id, email, email_confirmed_at, confirmed_at) values ('00000000-0000-0000-0000-0000000000d1', 'second@test.invalid', null, null);
  select raw_app_meta_data ->> 'role' into r from auth.users where id = '00000000-0000-0000-0000-0000000000d1';
  if r is not null then raise exception 'an unproved email got the role %', r; end if;
  update auth.users set email_confirmed_at = now() where id = '00000000-0000-0000-0000-0000000000d1';
  select raw_app_meta_data ->> 'role' into r from auth.users where id = '00000000-0000-0000-0000-0000000000d1';
  if r is distinct from 'admin2' then raise exception 'a proved second admin did not get the role'; end if;

  update auth.users set email_confirmed_at = null, confirmed_at = null where id = '00000000-0000-0000-0000-0000000000b2';
  update member_accounts set user_id = null where member_id = '10000000-0000-0000-0000-000000000001';
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","app_metadata":{}}', true);
  if link_member_account() is not null then raise exception 'an unproved email was joined to a member'; end if;
  update auth.users set email_confirmed_at = now() where id = '00000000-0000-0000-0000-0000000000b2';
  if link_member_account() is null then raise exception 'a proved email was not joined'; end if;
end $$;
