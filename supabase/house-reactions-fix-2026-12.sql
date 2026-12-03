-- tdJamaat: reactions and poll votes in a house chat, for everyone.
--
-- Run once in the Supabase SQL Editor (after house-chat-2026-11.sql and
-- house-polls-2026-12.sql). Safe to re-run.
--
-- The rules checked "may this person speak in the house" against the WRITER
-- of the message instead of the person reacting (inside the rule,
-- member_id meant the message's column). So a member could react to, or vote
-- in, only their own messages; on anyone else's they got
-- "new row violates row-level security policy for table house_message_amins".
-- Now the rules name the reacting person's own row.

drop policy if exists "say amin" on house_message_amins;
create policy "say amin" on house_message_amins for insert to authenticated
  with check (exists (select 1 from house_messages m
                      where m.id = house_message_amins.message_id
                        and can_speak_as(house_message_amins.member_id, m.house_id)));
drop policy if exists "take back amin" on house_message_amins;
create policy "take back amin" on house_message_amins for delete to authenticated
  using (exists (select 1 from house_messages m
                 where m.id = house_message_amins.message_id
                   and can_speak_as(house_message_amins.member_id, m.house_id)));

drop policy if exists "house vote" on house_poll_votes;
create policy "house vote" on house_poll_votes for insert to authenticated
  with check (exists (select 1 from house_messages m
                      where m.id = house_poll_votes.message_id
                        and can_speak_as(house_poll_votes.member_id, m.house_id)));
drop policy if exists "take back house vote" on house_poll_votes;
create policy "take back house vote" on house_poll_votes for delete to authenticated
  using (exists (select 1 from house_messages m
                 where m.id = house_poll_votes.message_id
                   and can_speak_as(house_poll_votes.member_id, m.house_id)));

-- Check: each rule names the reacting person (house_message_amins.member_id).
select polname, pg_get_expr(polwithcheck, polrelid) as rule from pg_policy
 where polrelid in ('house_message_amins'::regclass, 'house_poll_votes'::regclass) and polcmd = 'a';
