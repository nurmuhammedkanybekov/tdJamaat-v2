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

select polname, pg_get_expr(polwithcheck, polrelid) as rule from pg_policy
 where polrelid in ('house_message_amins'::regclass, 'house_poll_votes'::regclass) and polcmd = 'a';
