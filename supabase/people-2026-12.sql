-- tdJamaat: the person behind each login (December 2026).
--
-- Run once in the Supabase SQL Editor, after month-challenges-2026-12.sql,
-- tahajjud-rounds-2026-12.sql, plans-2026-11.sql and own-records-2026-12.sql.
-- Safe to run again.
--
-- 1. my_person_id(): the person behind whoever signed in.
--      a personal account (Google / email)  → its member, as before
--      a house login (Pannonia, Mester …)   → that house's captain now, the
--                                              roster's imam. When the admin
--                                              changes the captain in the
--                                              roster, the house login follows.
--      admin2, icl                           → the member whose address the
--                                              admin wrote for them in
--                                              "Мүчөлөрдүн кирүүсү" (if any)
--      the main admin                        → nobody
--    It is used only for what is personal: the month challenge, Tahajjud,
--    plans and recitations. Chats and everything else are unchanged.
--
-- 2. The month challenge: the member chooses the level before the month
--    begins; from its first day only their captain (or the admin) changes
--    it, and the captain's own only the admin. Changing a level never
--    touches what was done (progress is kept).
--
-- 3. A captain's own recitation is not confirmed by the captain himself: it
--    waits for the admin, as a member's waits for the captain.
--
-- 4. Handing a house to its new captain, in one step for the main admin
--    (Курам → the house → "Жаңы капитанга берүү"): the house login gets a
--    new password and its own address back (<slug>@tdjamaat.internal, so
--    nobody can reset it through a personal email), and every device still
--    signed in to it is signed out.

-- ---------------------------------------------------------------- 1. who
create or replace function my_person_id() returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    current_member_id(),
    (select m.id from members m
      where m.house_id = current_house_id() and m.role = 'imam' and coalesce(m.active, true)
      order by m.display_order, m.created_at
      limit 1),
    (select a.member_id from member_accounts a
      where coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin2', 'inspector')
        and a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
      limit 1)
  );
$$;

-- For the app: who "I" am (null: nobody).
create or replace function my_person() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when m.id is null then null else
    jsonb_build_object('member_id', m.id, 'name', m.name, 'house_id', m.house_id, 'house_name', h.name) end
  from (select my_person_id() as pid) x
  left join members m on m.id = x.pid
  left join houses h on h.id = m.house_id;
$$;
revoke all on function my_person() from public, anon;
grant execute on function my_person() to authenticated;

-- ---------------------------------------------------------------- 2. month challenge
-- The month's first day as the app counts it (kept from the first save), and
-- who last set the level.
alter table month_challenges add column if not exists starts_on date;
alter table month_challenges add column if not exists level_by text;
do $$ begin
  alter table month_challenges add constraint month_challenges_level_by check (level_by is null or level_by in ('member', 'leader', 'admin'));
exception when duplicate_object then null; end $$;

create or replace function prepare_month_challenge() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  role text := writer_role();
  admin boolean := role in ('admin', 'admin2');
  own boolean := new.member_id = my_person_id();
  begun boolean;
begin
  select m.house_id into new.house_id from members m where m.id = new.member_id;
  new.updated_at := now();

  -- The first day: set once, never moved by the member, never absurd.
  if tg_op = 'UPDATE' and old.starts_on is not null and not admin then
    new.starts_on := old.starts_on;
  elsif new.starts_on is not null then
    new.starts_on := least(greatest(new.starts_on, current_date - 40), current_date + 60);
  end if;
  begun := new.starts_on is not null and current_date >= new.starts_on;

  -- The admin: anything.
  if admin then
    if tg_op = 'INSERT' or new.level is distinct from old.level then
      new.chosen_at := now();
      new.level_by := case when own then 'member' else 'admin' end;
    end if;
    return new;
  end if;

  -- One's own month (a member, or a captain's own): the level and the
  -- progress; never the captain's targets or note.
  if own or role = 'member' then
    if tg_op = 'INSERT' then
      new.targets := '{}'::jsonb;
      new.note := null;
      new.chosen_at := now();
      new.level_by := 'member';
    else
      new.targets := old.targets;
      new.note := old.note;
      if new.level is distinct from old.level then
        if begun then
          raise exception 'level fixed: the month has begun' using errcode = 'P0001';
        end if;
        new.chosen_at := now();
        new.level_by := 'member';
      else
        new.chosen_at := old.chosen_at;
        new.level_by := old.level_by;
      end if;
    end if;
    return new;
  end if;

  -- The captain, for someone of their house (the policies check the house);
  -- icl changes nothing here.
  if tg_op = 'INSERT' then
    raise exception 'the member chooses the level';
  end if;
  new.progress := old.progress;
  if role = 'leader' then
    if new.level is distinct from old.level then
      new.chosen_at := now();
      new.level_by := 'leader';
    else
      new.chosen_at := old.chosen_at;
      new.level_by := old.level_by;
    end if;
  else
    new.level := old.level;
    new.targets := old.targets;
    new.note := old.note;
    new.chosen_at := old.chosen_at;
    new.level_by := old.level_by;
  end if;
  return new;
end;
$$;

drop policy if exists "read month_challenges" on month_challenges;
create policy "read month_challenges" on month_challenges for select to authenticated
  using (can_view_results() or member_id = my_person_id());
drop policy if exists "member keeps own challenge" on month_challenges;
create policy "member keeps own challenge" on month_challenges for insert to authenticated
  with check (member_id = my_person_id());
drop policy if exists "member updates own challenge" on month_challenges;
create policy "member updates own challenge" on month_challenges for update to authenticated
  using (member_id = my_person_id()) with check (member_id = my_person_id());
-- Taking one's own month back only before it begins (no way round the lock).
drop policy if exists "admin removes challenge" on month_challenges;
create policy "admin removes challenge" on month_challenges for delete to authenticated
  using (is_admin() or (member_id = my_person_id() and (starts_on is null or current_date < starts_on)));

-- ---------------------------------------------------------------- Tahajjud
drop policy if exists "read tahajjud_rounds" on tahajjud_rounds;
create policy "read tahajjud_rounds" on tahajjud_rounds for select to authenticated
  using (can_view_results() or member_id = my_person_id());
drop policy if exists "member keeps own tahajjud" on tahajjud_rounds;
create policy "member keeps own tahajjud" on tahajjud_rounds for insert to authenticated
  with check (member_id = my_person_id());
drop policy if exists "member updates own tahajjud" on tahajjud_rounds;
create policy "member updates own tahajjud" on tahajjud_rounds for update to authenticated
  using (member_id = my_person_id()) with check (member_id = my_person_id());
drop policy if exists "member leaves own tahajjud" on tahajjud_rounds;
create policy "member leaves own tahajjud" on tahajjud_rounds for delete to authenticated
  using (member_id = my_person_id() or is_admin());

-- ---------------------------------------------------------------- plans and recitations
drop policy if exists "member writes own plans" on memorization_goals;
create policy "member writes own plans" on memorization_goals for all to authenticated
  using (member_id = my_person_id()) with check (member_id = my_person_id());
drop policy if exists "member reads own memorization_goals" on memorization_goals;
create policy "member reads own memorization_goals" on memorization_goals for select to authenticated
  using (member_id = my_person_id());

drop policy if exists "person reads own memorization" on memorization;
create policy "person reads own memorization" on memorization for select to authenticated
  using (member_id = my_person_id());
drop policy if exists "member notes own recitation" on memorization;
create policy "member notes own recitation" on memorization for insert to authenticated
  with check (member_id = my_person_id());
drop policy if exists "member fixes own note" on memorization;
create policy "member fixes own note" on memorization for update to authenticated
  using (member_id = my_person_id()) with check (member_id = my_person_id());
drop policy if exists "member takes back own note" on memorization;
create policy "member takes back own note" on memorization for delete to authenticated
  using (member_id = my_person_id());

drop policy if exists "read plan_events" on plan_events;
create policy "read plan_events" on plan_events for select to authenticated
  using (can_view_results() or member_id = my_person_id());
drop policy if exists "read study_log" on study_log;
create policy "read study_log" on study_log for select to authenticated
  using (can_view_results() or member_id = my_person_id());
drop policy if exists "write study_log" on study_log;
create policy "write study_log" on study_log for all to authenticated
  using (is_admin() or is_my_member(member_id) or member_id = my_person_id())
  with check (is_admin() or is_my_member(member_id) or member_id = my_person_id());

-- ---------------------------------------------------------------- 3. recitations heard
-- Staff confirm what they write down for others; one's own waits for
-- someone else. A member's change to a note sends it back to be heard again.
create or replace function prepare_recitation() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  role text := writer_role();
  staff boolean := role in ('admin', 'admin2', 'leader');
  own boolean := new.member_id = my_person_id();
begin
  if new.house_id is null or tg_op = 'INSERT' then
    select m.house_id into new.house_id from members m where m.id = new.member_id;
  end if;
  if new.category = 'quran' then
    new.amount := new.ayah_to - new.ayah_from + 1;
  end if;
  if tg_op = 'INSERT' then
    new.created_by_role := role;
    new.verified := staff and not own;
  elsif not staff or own then
    if (new.category, new.title, new.surah, new.ayah_from, new.ayah_to, new.amount, new.recited_on)
       is distinct from (old.category, old.title, old.surah, old.ayah_from, old.ayah_to, old.amount, old.recited_on) then
      new.verified := false;
    else
      new.verified := old.verified;
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------- 4. hand over a house
create or replace function hand_over_house(p_house uuid, p_password text) returns text
language plpgsql security definer set search_path = public, auth, extensions as $$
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
         encrypted_password = crypt(p_password, gen_salt('bf')),
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         recovery_token = '',
         updated_at = now()
   where id = uid;
  update auth.identities
     set identity_data = coalesce(identity_data, '{}'::jsonb) || jsonb_build_object('email', addr),
         updated_at = now()
   where user_id = uid and provider = 'email';
  -- Signed out everywhere; any reset link sent before is void.
  delete from auth.sessions where user_id = uid;
  if to_regclass('auth.one_time_tokens') is not null then
    execute 'delete from auth.one_time_tokens where user_id = $1' using uid;
  end if;
  return addr;
end;
$$;
revoke all on function hand_over_house(uuid, text) from public, anon;
grant execute on function hand_over_house(uuid, text) to authenticated;

notify pgrst, 'reload schema';

-- Check: each house's captain now (the house login's person).
select h.name as house, m.name as captain
from houses h
left join lateral (select m.name from members m where m.house_id = h.id and m.role = 'imam' and coalesce(m.active, true) order by m.display_order limit 1) m on true
order by h.name;
