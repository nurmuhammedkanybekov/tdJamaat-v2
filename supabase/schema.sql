create extension if not exists "pgcrypto";

create table houses (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,           -- display name, e.g. "Danjanich"
  slug text not null unique,           -- stable identifier used for login, e.g. "damjanich"
  display_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

comment on column houses.slug is
  'Used to build that house''s login email (<slug>@tdjamaat.internal). Change the display name freely; avoid changing the slug once an auth account exists for it.';

create table members (
  id uuid primary key default gen_random_uuid(),
  house_id uuid not null references houses(id) on delete cascade,
  name text not null,
  role text not null check (role in ('imam', 'zam', 'member')),
  photo_url text,
  display_order int not null default 0,
  active boolean not null default true, -- soft-remove instead of deleting, keeps history intact
  created_at timestamptz not null default now()
);

create index idx_members_house on members(house_id);

create table weeks (
  week_number int primary key,
  start_date date,
  end_date date,
  created_at timestamptz not null default now()
);

create table weekly_metrics (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  week_number int not null references weeks(week_number) on delete cascade,
  actual jsonb not null default '{}'::jsonb,
  target jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (member_id, week_number)
);

create index idx_weekly_metrics_week on weekly_metrics(week_number);
create index idx_weekly_metrics_member on weekly_metrics(member_id);

create table house_activity (
  id uuid primary key default gen_random_uuid(),
  house_id uuid not null references houses(id) on delete cascade,
  week_number int not null references weeks(week_number) on delete cascade,
  activity jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (house_id, week_number)
);

create index idx_house_activity_week on house_activity(week_number);

alter table houses enable row level security;
alter table members enable row level security;
alter table weeks enable row level security;
alter table weekly_metrics enable row level security;
alter table house_activity enable row level security;

create policy "public read houses" on houses for select using (true);
create policy "public read members" on members for select using (true);
create policy "public read weeks" on weeks for select using (true);
create policy "public read weekly_metrics" on weekly_metrics for select using (true);
create policy "public read house_activity" on house_activity for select using (true);

create or replace function is_admin() returns boolean
language sql stable as $$
  select coalesce((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin', false);
$$;

create or replace function current_house_id() returns uuid
language sql stable as $$
  select nullif(auth.jwt() -> 'user_metadata' ->> 'house_id', '')::uuid;
$$;

create policy "admin manage houses" on houses
  for all to authenticated using (is_admin()) with check (is_admin());

create policy "admin manage members" on members
  for all to authenticated using (is_admin()) with check (is_admin());

create policy "admin manage weeks" on weeks
  for all to authenticated using (is_admin()) with check (is_admin());

create policy "leader/admin write weekly_metrics" on weekly_metrics
  for all to authenticated
  using (is_admin() or member_id in (select id from members where house_id = current_house_id()))
  with check (is_admin() or member_id in (select id from members where house_id = current_house_id()));

create policy "leader/admin write house_activity" on house_activity
  for all to authenticated
  using (is_admin() or house_id = current_house_id())
  with check (is_admin() or house_id = current_house_id());
