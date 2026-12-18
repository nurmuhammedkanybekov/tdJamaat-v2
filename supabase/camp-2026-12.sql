-- Camp challenge (December 2026): a few days together, and a race in five
-- kinds of worship — Quran pages, Jawshan parts, book pages, salawat and
-- qada prayers — with one board for everyone in it.
--
--   camps        one row per camp: its name, days, when counting begins and
--                ends, and how many points each kind is worth (changeable).
--   camp_people  who is in. A member of the jamaat is in at once; anyone
--                else asks, and the admin lets them in (or not).
--   camp_log     every amount added, with its time: what the app counted by
--                itself, what the person wrote in, and any correction.
--
-- The database decides who may write what (see prepare_camp_log): a person
-- adds only their own, only while the camp is open; the admin may correct
-- anyone; a captain may correct the people of their own house.
-- Run once in the SQL Editor. Safe to run again.

create table if not exists camps (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 80),
  first_day date not null,
  last_day date not null check (last_day >= first_day),
  -- counting begins (e.g. the first day's Dhuhr); the admin may move it
  starts_at timestamptz not null,
  -- the admin ends it; without that it ends when its last day is over
  closed_at timestamptz,
  -- points per amount: { "quran": [10, 1], "salawat": [5, 150], ... }
  points jsonb not null default '{"quran":[10,1],"cevsen":[1,1],"book":[5,1],"salawat":[5,150],"qada":[30,5]}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists camp_people (
  camp_id uuid not null references camps(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  member_id uuid references members(id) on delete set null,
  house_id uuid references houses(id) on delete set null,
  status text not null default 'asked' check (status in ('in', 'asked', 'no')),
  asked_at timestamptz not null default now(),
  decided_at timestamptz,
  primary key (camp_id, user_id)
);
create index if not exists camp_people_status on camp_people (camp_id, status);

create table if not exists camp_log (
  id bigint generated always as identity primary key,
  camp_id uuid not null references camps(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('quran', 'cevsen', 'book', 'salawat', 'qada')),
  amount int not null check (amount <> 0 and amount between -20000 and 20000),
  -- 'app': counted by the app; 'hand': written in by the person; 'staff': a correction
  source text not null default 'hand' check (source in ('app', 'hand', 'staff')),
  note text check (note is null or length(note) <= 200),
  at timestamptz not null default now(),
  by uuid default auth.uid()
);
create index if not exists camp_log_person on camp_log (camp_id, user_id);

-- ------------------------------------------------------------------ helpers
-- The camp is counting now.
create or replace function camp_open(c camps) returns boolean
language sql stable as $$
  select now() >= c.starts_at
     and c.closed_at is null
     and now() < ((c.last_day + 1)::timestamp at time zone 'Europe/Budapest');
$$;

-- The caller may correct this person: the admin anyone, a captain their house.
create or replace function camp_can_correct(p_camp uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin()
      or (jwt_role() = 'leader' and exists (
            select 1 from camp_people p
             where p.camp_id = p_camp and p.user_id = p_user
               and p.house_id is not null and p.house_id = current_house_id()));
$$;
revoke all on function camp_can_correct(uuid, uuid) from public, anon;
grant execute on function camp_can_correct(uuid, uuid) to authenticated;

-- The caller is in this camp, or looks after it.
create or replace function camp_can_see(p_camp uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or jwt_role() = 'leader'
      or exists (select 1 from camp_people p where p.camp_id = p_camp and p.user_id = auth.uid() and p.status = 'in');
$$;
revoke all on function camp_can_see(uuid) from public, anon;
grant execute on function camp_can_see(uuid) to authenticated;

-- ------------------------------------------------------------------ joining
-- Who someone is decides how they join: a member of the jamaat is in at
-- once, under their roster name and house; anyone else asks.
create or replace function prepare_camp_person() returns trigger
language plpgsql security definer set search_path = public as $$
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
    elsif is_admin() then
      new.member_id := null;
      new.house_id := null;
      new.status := 'in';
      new.decided_at := now();
    else
      new.member_id := null;
      new.house_id := null;
      new.status := 'asked';
      new.decided_at := null;
    end if;
  else
    -- Only the admin changes a place in the camp (or a name).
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
$$;
drop trigger if exists camp_people_prepare on camp_people;
create trigger camp_people_prepare before insert or update on camp_people
  for each row execute function prepare_camp_person();

-- ------------------------------------------------------------------ logging
create or replace function prepare_camp_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c camps;
  mine boolean := new.user_id = auth.uid();
begin
  select * into c from camps where id = new.camp_id;
  if c.id is null then raise exception 'no such camp'; end if;
  new.at := now();
  new.by := auth.uid();
  if not mine then
    if not camp_can_correct(new.camp_id, new.user_id) then
      raise exception 'not yours to change';
    end if;
    new.source := 'staff';
    return new;
  end if;
  -- One's own: only while the camp is counting, and only when let in.
  if not exists (select 1 from camp_people p where p.camp_id = new.camp_id and p.user_id = new.user_id and p.status = 'in') then
    raise exception 'not in this camp';
  end if;
  if not camp_open(c) and not is_admin() then
    raise exception 'the camp is not counting now';
  end if;
  if new.source = 'staff' and not is_admin() then new.source := 'hand'; end if;
  -- What one person can sensibly add at once.
  if abs(new.amount) > case new.kind when 'quran' then 604 when 'cevsen' then 202 when 'book' then 1000
                                     when 'salawat' then 20000 when 'qada' then 100 end then
    raise exception 'too much at once';
  end if;
  return new;
end;
$$;
drop trigger if exists camp_log_prepare on camp_log;
create trigger camp_log_prepare before insert on camp_log
  for each row execute function prepare_camp_log();

-- ------------------------------------------------------------------ access
alter table camps enable row level security;
alter table camp_people enable row level security;
alter table camp_log enable row level security;

drop policy if exists "camps read" on camps;
create policy "camps read" on camps for select to authenticated using (true);
drop policy if exists "camps admin" on camps;
create policy "camps admin" on camps for all to authenticated using (is_admin()) with check (is_admin());

drop policy if exists "camp people read" on camp_people;
create policy "camp people read" on camp_people for select to authenticated
  using (user_id = auth.uid() or is_admin());
drop policy if exists "camp people join" on camp_people;
create policy "camp people join" on camp_people for insert to authenticated
  with check (user_id = auth.uid() or is_admin());
drop policy if exists "camp people admin" on camp_people;
create policy "camp people admin" on camp_people for update to authenticated
  using (is_admin()) with check (is_admin());
drop policy if exists "camp people leave" on camp_people;
create policy "camp people leave" on camp_people for delete to authenticated
  using (is_admin() or (user_id = auth.uid() and status = 'asked'));

drop policy if exists "camp log read" on camp_log;
create policy "camp log read" on camp_log for select to authenticated
  using (user_id = auth.uid() or camp_can_correct(camp_id, user_id));
drop policy if exists "camp log add" on camp_log;
create policy "camp log add" on camp_log for insert to authenticated with check (true);
drop policy if exists "camp log admin" on camp_log;
create policy "camp log admin" on camp_log for delete to authenticated using (is_admin());

-- ------------------------------------------------------------------ the board
-- Everyone in the camp with their totals per kind (never below zero), for
-- those who may see it. Points are worked out in the app from camps.points,
-- so a change of points shows at once.
create or replace function camp_board(p_camp uuid)
returns table (user_id uuid, name text, house_name text, guest boolean, totals jsonb, last_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.name, h.name, p.member_id is null,
         coalesce((select jsonb_object_agg(k.kind, greatest(k.n, 0))
                     from (select l.kind, sum(l.amount) as n from camp_log l
                            where l.camp_id = p.camp_id and l.user_id = p.user_id group by l.kind) k), '{}'::jsonb),
         (select max(l.at) from camp_log l where l.camp_id = p.camp_id and l.user_id = p.user_id)
    from camp_people p
    left join houses h on h.id = p.house_id
   where p.camp_id = p_camp and p.status = 'in' and camp_can_see(p_camp);
$$;
revoke all on function camp_board(uuid) from public, anon;
grant execute on function camp_board(uuid) to authenticated;

-- Those waiting to be let in (the admin only).
create or replace function camp_requests(p_camp uuid)
returns table (user_id uuid, name text, email text, asked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.name, u.email::text, p.asked_at
    from camp_people p join auth.users u on u.id = p.user_id
   where p.camp_id = p_camp and p.status = 'asked' and is_admin()
   order by p.asked_at;
$$;
revoke all on function camp_requests(uuid) from public, anon;
grant execute on function camp_requests(uuid) to authenticated;

-- Check: the three tables are there.
select table_name from information_schema.tables
 where table_schema = 'public' and table_name in ('camps', 'camp_people', 'camp_log') order by 1;
