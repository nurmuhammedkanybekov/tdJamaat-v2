insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-photos', 'member-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public read member photos" on storage.objects;
create policy "public read member photos" on storage.objects
  for select using (bucket_id = 'member-photos');

drop policy if exists "leader/admin upload member photos" on storage.objects;
create policy "leader/admin upload member photos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'member-photos'
    and (is_admin() or (storage.foldername(name))[1] = current_house_id()::text)
  );

drop policy if exists "leader/admin replace member photos" on storage.objects;
create policy "leader/admin replace member photos" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'member-photos'
    and (is_admin() or (storage.foldername(name))[1] = current_house_id()::text)
  )
  with check (
    bucket_id = 'member-photos'
    and (is_admin() or (storage.foldername(name))[1] = current_house_id()::text)
  );

drop policy if exists "leader/admin delete member photos" on storage.objects;
create policy "leader/admin delete member photos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'member-photos'
    and (is_admin() or (storage.foldername(name))[1] = current_house_id()::text)
  );

drop policy if exists "leader update own house members" on members;
create policy "leader update own house members" on members
  for update to authenticated
  using (is_admin() or house_id = current_house_id())
  with check (is_admin() or house_id = current_house_id());

create or replace function restrict_member_update_to_photo() returns trigger
language plpgsql as $$
begin
  if not is_admin() then
    if new.name is distinct from old.name
       or new.role is distinct from old.role
       or new.house_id is distinct from old.house_id
       or new.display_order is distinct from old.display_order
       or new.active is distinct from old.active
    then
      raise exception 'Leaders can only update a member''s photo';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_restrict_member_update on members;
create trigger trg_restrict_member_update
  before update on members
  for each row execute function restrict_member_update_to_photo();
