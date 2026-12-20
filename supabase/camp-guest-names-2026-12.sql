-- Camp guests by their own names (2026-12): a guest who joined while the app
-- was still finding out who they were got the word "guest" as a name. The
-- name now comes from their own account (Google name, else the part of the
-- address before @), and the names already saved are put right.
-- Run in the Supabase SQL Editor (new query, nothing highlighted).

create or replace function camp_guest_name(p_user uuid, p_given text) returns text
language sql stable security definer set search_path = public, auth as $fn$
  select left(coalesce(
    case when btrim(coalesce(p_given, '')) in ('', '-', 'Конок', 'Konok', 'Гость', 'Guest', 'конок', 'гость', 'guest') then null else btrim(p_given) end,
    nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''),
    nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(u.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(u.email, '@', 1), ''),
    '-'), 60)
  from auth.users u where u.id = p_user;
$fn$;
revoke all on function camp_guest_name(uuid, text) from public, anon, authenticated;

create or replace function prepare_camp_person() returns trigger
language plpgsql security definer set search_path = public as $fn$
declare
  m record;
begin
  if tg_op = 'INSERT' then
    if new.user_id is distinct from auth.uid() and not is_admin() then
      raise exception 'one joins for oneself';
    end if;
    select mm.id, mm.name, mm.house_id into m
      from member_accounts a join members mm on mm.id = a.member_id
     where a.user_id = new.user_id and coalesce(mm.active, true)
     limit 1;
    new.asked_at := now();
    if m.id is not null then
      new.member_id := m.id;
      new.house_id := m.house_id;
      new.name := m.name;
      new.status := 'in';
      new.decided_at := now();
    else
      new.member_id := null;
      new.house_id := null;
      new.name := coalesce(camp_guest_name(new.user_id, new.name), '-');
      if is_admin() then
        new.status := 'in';
        new.decided_at := now();
      else
        new.status := 'asked';
        new.decided_at := null;
      end if;
    end if;
  else
    if not is_admin() then
      raise exception 'only the admin decides';
    end if;
    new.camp_id := old.camp_id;
    new.user_id := old.user_id;
    new.member_id := old.member_id;
    new.house_id := old.house_id;
    new.asked_at := old.asked_at;
    if new.status is distinct from old.status then new.decided_at := now(); end if;
  end if;
  return new;
end;
$fn$;

-- The names already saved as "guest".
alter table camp_people disable trigger camp_people_prepare;
update camp_people p set name = coalesce(camp_guest_name(p.user_id, p.name), p.name)
 where p.member_id is null;
alter table camp_people enable trigger camp_people_prepare;

-- check: the guests and their names now
select c.name as camp, p.name, p.status
  from camp_people p join camps c on c.id = p.camp_id
 where p.member_id is null
 order by c.name, p.name;
