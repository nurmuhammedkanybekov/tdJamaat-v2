create table if not exists user_store (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key text not null,
  value jsonb not null check (pg_column_size(value) <= 262144),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table user_store drop constraint if exists user_store_key_check;
alter table user_store add constraint user_store_key_check
  check (key in ('zikr', 'practice', 'quran', 'tasbihat', 'city', 'calendar'));

create or replace function touch_user_store() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists touch_user_store on user_store;
create trigger touch_user_store before insert or update on user_store
  for each row execute function touch_user_store();

create or replace function is_personal_google() returns boolean
language sql stable as $$
  select auth.uid() is not null
     and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = ''
     and auth.jwt() -> 'app_metadata' ->> 'provider' = 'google';
$$;

alter table user_store enable row level security;
drop policy if exists "own store" on user_store;
create policy "own store" on user_store for all to authenticated
  using (user_id = auth.uid() and is_personal_google())
  with check (user_id = auth.uid() and is_personal_google());

revoke all on user_store from anon;
grant select, insert, update, delete on user_store to authenticated;

create or replace function delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_personal_google() then
    raise exception 'only a personal Google account can be deleted here';
  end if;
  if current_member_id() is not null then
    raise exception 'a member''s account is removed by the admin';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;

select tablename, policyname, cmd from pg_policies where tablename = 'user_store';
