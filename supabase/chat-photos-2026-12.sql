create or replace function chat_photos() returns table (user_id uuid, path text)
language sql stable security definer set search_path = public as $$
  select a.user_id, m.photo_url
    from member_accounts a join members m on m.id = a.member_id
   where a.user_id is not null and m.photo_url is not null and m.photo_url <> ''
     and auth.uid() is not null;
$$;
revoke all on function chat_photos() from public, anon;
grant execute on function chat_photos() to authenticated;

drop policy if exists "member sees chat people's photos" on storage.objects;
create policy "member sees chat people's photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'member-photos' and current_member_id() is not null
         and split_part(split_part(name, '/', 2), '.', 1) in (
           select a.member_id::text from member_accounts a where a.user_id is not null));

select count(*) as chat_photos from chat_photos();
