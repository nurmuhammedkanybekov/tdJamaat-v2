-- tdJamaat: people's own photos in the chats.
--
-- Run once in the Supabase SQL Editor (after members-2026-11.sql,
-- member-photos-2026-11.sql and chats-2026-12.sql). In the chats a person was
-- shown as a diamond with an initial; now their own photo, when they have one.
--
-- 1. chat_photos(): each signed-in member account with a photo → where the
--    photo is kept. Only members who have an account (the same people the
--    chats already list by name); nothing about anyone else.
-- 2. A member may open those photos (until now only their own house's).
--    Staff could already open every photo. Safe to re-run.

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

-- Check: how many people's photos the chats can show.
select count(*) as chat_photos from chat_photos();
