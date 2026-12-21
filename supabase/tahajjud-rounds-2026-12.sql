create table if not exists tahajjud_rounds (
  member_id uuid not null references members(id) on delete cascade,
  start date not null,
  nights date[] not null default '{}',
  house_id uuid references houses(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (member_id, start),
  check (cardinality(nights) <= 60)
);
create index if not exists tahajjud_rounds_start on tahajjud_rounds (start);

create or replace function prepare_tahajjud_round() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select m.house_id into new.house_id from members m where m.id = new.member_id;
  new.updated_at := now();
  new.nights := array(select distinct n from unnest(new.nights) n where n >= new.start and n < new.start + 60 order by n);
  return new;
end;
$$;

drop trigger if exists tahajjud_rounds_prepare on tahajjud_rounds;
create trigger tahajjud_rounds_prepare before insert or update on tahajjud_rounds
  for each row execute function prepare_tahajjud_round();

alter table tahajjud_rounds enable row level security;

drop policy if exists "read tahajjud_rounds" on tahajjud_rounds;
create policy "read tahajjud_rounds" on tahajjud_rounds for select to authenticated
  using (can_view_results() or member_id = current_member_id());

drop policy if exists "member keeps own tahajjud" on tahajjud_rounds;
create policy "member keeps own tahajjud" on tahajjud_rounds for insert to authenticated
  with check (member_id = current_member_id());

drop policy if exists "member updates own tahajjud" on tahajjud_rounds;
create policy "member updates own tahajjud" on tahajjud_rounds for update to authenticated
  using (member_id = current_member_id()) with check (member_id = current_member_id());

drop policy if exists "member leaves own tahajjud" on tahajjud_rounds;
create policy "member leaves own tahajjud" on tahajjud_rounds for delete to authenticated
  using (member_id = current_member_id() or is_admin());

revoke all on tahajjud_rounds from anon;
grant select, insert, update, delete on tahajjud_rounds to authenticated;

select tablename, policyname, cmd from pg_policies where tablename = 'tahajjud_rounds' order by policyname;
