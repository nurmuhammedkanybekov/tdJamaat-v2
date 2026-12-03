-- tdJamaat: the admins, the icl and the captains' accounts get a photo and a
-- name of their own, like everyone else.
--
-- Run once in the Supabase SQL Editor, after update-2026-12.sql. Each of
-- these accounts can then put its own photo (menu → tap the round picture)
-- and its own name (menu → tap the name). Photos stay private: only people
-- signed in to the site see them. Safe to re-run.

-- Which photo each account uses (the picture itself is in storage).
create table if not exists account_photos (
  user_id uuid primary key references auth.users(id) on delete cascade,
  path text not null check (path like 'staff/%'),
  updated_at timestamptz not null default now()
);
alter table account_photos enable row level security;
revoke all on account_photos from anon;
grant select, insert, update, delete on account_photos to authenticated;

drop policy if exists "signed-in read account photos" on account_photos;
create policy "signed-in read account photos" on account_photos for select to authenticated using (true);
drop policy if exists "own account photo" on account_photos;
create policy "own account photo" on account_photos for all to authenticated
  using (user_id = auth.uid() and jwt_role() in ('admin', 'admin2', 'inspector', 'leader'))
  with check (user_id = auth.uid() and jwt_role() in ('admin', 'admin2', 'inspector', 'leader'));

-- The pictures: staff/<the account's id>/…, in the same private bucket.
drop policy if exists "signed-in see staff photos" on storage.objects;
create policy "signed-in see staff photos" on storage.objects for select to authenticated
  using (bucket_id = 'member-photos' and (storage.foldername(name))[1] = 'staff');
drop policy if exists "staff puts own photo" on storage.objects;
create policy "staff puts own photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'member-photos' and (storage.foldername(name))[1] = 'staff' and (storage.foldername(name))[2] = auth.uid()::text);
drop policy if exists "staff replaces own photo" on storage.objects;
create policy "staff replaces own photo" on storage.objects for update to authenticated
  using (bucket_id = 'member-photos' and (storage.foldername(name))[1] = 'staff' and (storage.foldername(name))[2] = auth.uid()::text);
drop policy if exists "staff removes own photo" on storage.objects;
create policy "staff removes own photo" on storage.objects for delete to authenticated
  using (bucket_id = 'member-photos' and (storage.foldername(name))[1] = 'staff' and (storage.foldername(name))[2] = auth.uid()::text);

-- Messages in the jamaat's chats carry the writer's own name when it has one
-- (the admins and the icl; captains and members as before).
create or replace function prepare_jamaat_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  new.created_at := now();
  new.body := btrim(new.body);
  new.author_role := jwt_role();
  if new.author_role in ('admin', 'inspector', 'admin2') then
    new.member_id := null;
    new.house_id := null;
  elsif new.author_role = 'leader' then
    new.house_id := current_house_id();
    if new.member_id is not null and not exists (select 1 from members x where x.id = new.member_id and x.house_id = new.house_id) then
      new.member_id := null;
    end if;
  else
    new.member_id := current_member_id();
    new.house_id := member_house_id();
  end if;
  new.author_name := case when new.author_role in ('admin', 'admin2', 'inspector') then own_display_name(auth.uid())
                          else (select x.name from members x where x.id = new.member_id) end;
  new.house_name := (select h.name from houses h where h.id = new.house_id);
  return new;
end;
$$;

-- Check.
select count(*) as photos from account_photos;
