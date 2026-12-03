-- tdJamaat — polls in the house chat (Dec 2026). Run after
-- house-chat-2026-11.sql and polls-dm-2026-11.sql. Safe to re-run.
--
-- A message in a house's own chat can be a poll, as in the jamaat chats:
-- its text is the question, `poll` holds the options (2–8), whether more
-- than one may be chosen, and whether it is closed. A vote is a person's
-- (member_id), as the reactions are; in a one-choice poll a new vote replaces
-- the old one. The author, the house's captain or the admin can close it.
-- Text only: no files, nothing that costs storage.

alter table house_messages add column if not exists poll jsonb;
alter table house_messages drop constraint if exists house_poll_shape;
alter table house_messages add constraint house_poll_shape check (
  poll is null or (
    jsonb_typeof(poll -> 'options') = 'array'
    and jsonb_array_length(poll -> 'options') between 2 and 8
    and pg_column_size(poll) <= 4000));

create table if not exists house_poll_votes (
  message_id bigint not null references house_messages(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  option int not null check (option between 0 and 7),
  created_at timestamptz not null default now(),
  primary key (message_id, member_id, option)
);

create or replace function prepare_house_poll_vote() returns trigger
language plpgsql security definer set search_path = public as $$
declare p jsonb;
begin
  select m.poll into p from house_messages m where m.id = new.message_id;
  if p is null or coalesce((p ->> 'closed')::boolean, false) or new.option >= jsonb_array_length(p -> 'options') then
    raise exception 'this poll does not take this vote';
  end if;
  if not coalesce((p ->> 'multi')::boolean, false) then
    delete from house_poll_votes v where v.message_id = new.message_id and v.member_id = new.member_id;
  end if;
  new.created_at := now();
  return new;
end;
$$;
drop trigger if exists prepare_house_poll_vote on house_poll_votes;
create trigger prepare_house_poll_vote before insert on house_poll_votes
  for each row execute function prepare_house_poll_vote();

create or replace function close_house_poll(m bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update house_messages set poll = jsonb_set(poll, '{closed}', 'true'::jsonb)
   where id = m and poll is not null
     and (is_admin() or house_id = current_house_id() or (member_id = current_member_id() and house_id = member_house_id()));
end;
$$;
revoke all on function close_house_poll(bigint) from public, anon;
grant execute on function close_house_poll(bigint) to authenticated;

alter table house_poll_votes enable row level security;
drop policy if exists "read house poll votes" on house_poll_votes;
create policy "read house poll votes" on house_poll_votes for select to authenticated
  using (exists (select 1 from house_messages m where m.id = message_id and can_read_house(m.house_id)));
drop policy if exists "house vote" on house_poll_votes;
create policy "house vote" on house_poll_votes for insert to authenticated
  with check (exists (select 1 from house_messages m where m.id = house_poll_votes.message_id and can_speak_as(house_poll_votes.member_id, m.house_id)));
drop policy if exists "take back house vote" on house_poll_votes;
create policy "take back house vote" on house_poll_votes for delete to authenticated
  using (exists (select 1 from house_messages m where m.id = house_poll_votes.message_id and can_speak_as(house_poll_votes.member_id, m.house_id)));
revoke all on house_poll_votes from anon;
grant select, insert, delete on house_poll_votes to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'house_poll_votes') then
      execute 'alter publication supabase_realtime add table house_poll_votes';
    end if;
  end if;
end $$;

notify pgrst, 'reload schema';

-- Check: the new column and table.
select column_name from information_schema.columns where table_name = 'house_messages' and column_name = 'poll'
union all
select 'house_poll_votes' from information_schema.tables where table_name = 'house_poll_votes';
