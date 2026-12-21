create table if not exists month_challenges (
  member_id uuid not null references members(id) on delete cascade,
  month text not null check (month ~ '^1[0-9]{3}-(07|08|09)$'),
  level text not null check (level in ('gold', 'silver', 'bronze')),
  targets jsonb not null default '{}'::jsonb,
  progress jsonb not null default '{}'::jsonb,
  note text check (note is null or length(note) <= 400),
  house_id uuid references houses(id) on delete set null,
  chosen_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (member_id, month),
  check (pg_column_size(progress) < 65536 and pg_column_size(targets) < 8192)
);
create index if not exists month_challenges_month on month_challenges (month);

create or replace function prepare_month_challenge() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  role text := writer_role();
begin
  select m.house_id into new.house_id from members m where m.id = new.member_id;
  new.updated_at := now();
  if role = 'member' then
    if tg_op = 'INSERT' then
      new.targets := '{}'::jsonb;
      new.note := null;
      new.chosen_at := now();
    else
      new.targets := old.targets;
      new.note := old.note;
      if new.level is distinct from old.level then new.chosen_at := now(); else new.chosen_at := old.chosen_at; end if;
    end if;
  elsif role in ('leader', 'inspector') then
    if tg_op = 'INSERT' then
      raise exception 'the member chooses the level';
    end if;
    new.level := old.level;
    new.progress := old.progress;
    new.chosen_at := old.chosen_at;
  end if;
  return new;
end;
$$;

drop trigger if exists month_challenges_prepare on month_challenges;
create trigger month_challenges_prepare before insert or update on month_challenges
  for each row execute function prepare_month_challenge();

alter table month_challenges enable row level security;

drop policy if exists "read month_challenges" on month_challenges;
create policy "read month_challenges" on month_challenges for select to authenticated
  using (can_view_results() or member_id = current_member_id());

drop policy if exists "member keeps own challenge" on month_challenges;
create policy "member keeps own challenge" on month_challenges for insert to authenticated
  with check (member_id = current_member_id());

drop policy if exists "member updates own challenge" on month_challenges;
create policy "member updates own challenge" on month_challenges for update to authenticated
  using (member_id = current_member_id()) with check (member_id = current_member_id());

drop policy if exists "captain adjusts challenge" on month_challenges;
create policy "captain adjusts challenge" on month_challenges for update to authenticated
  using (is_admin() or is_my_member(member_id)) with check (is_admin() or is_my_member(member_id));

drop policy if exists "admin removes challenge" on month_challenges;
create policy "admin removes challenge" on month_challenges for delete to authenticated
  using (is_admin() or member_id = current_member_id());

revoke all on month_challenges from anon;
grant select, insert, update, delete on month_challenges to authenticated;

select tablename, policyname, cmd from pg_policies where tablename = 'month_challenges' order by policyname;
