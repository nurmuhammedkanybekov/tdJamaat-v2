-- tdJamaat: a member fixes their own memorization note.
--
-- Run once in the Supabase SQL Editor (after plans-2026-11.sql). A member
-- could already write down what they memorized and take back a note no one
-- has heard yet; now they can also correct it (the ayahs, the amount, the
-- day). Once a captain has heard it, only the captain or the admin changes
-- it. Marking it as heard stays with the captain and the admin (the trigger
-- in plans-2026-11.sql keeps it so). Safe to re-run.

drop policy if exists "member fixes own note" on memorization;
create policy "member fixes own note" on memorization for update to authenticated
  using (member_id = current_member_id() and not verified)
  with check (member_id = current_member_id() and not verified);

-- Check: the rules on memorization.
select policyname, cmd from pg_policies where tablename = 'memorization' order by policyname;
