-- tdJamaat: handwritten pages in the notes book follow a personal account.
--
-- Run once in the Supabase SQL Editor (after accounts-2026-11.sql and
-- prefs-2026-12.sql). Safe to re-run.
--
-- user_store may now keep 'ink': the strokes of handwritten pages (iPad and
-- pencil). They are kept apart from the calendar and the text notes, so a
-- text note is never sent again because of a drawing. Handwriting is bigger
-- than text: 'ink' may hold up to 4 MB, every other key 1 MB as before.

alter table user_store drop constraint if exists user_store_key_check;
alter table user_store add constraint user_store_key_check
  check (key in ('zikr', 'practice', 'quran', 'tasbihat', 'city', 'calendar', 'prefs', 'ink'));

-- The size limit by key (it was one limit on the value alone).
alter table user_store drop constraint if exists user_store_value_check;
alter table user_store drop constraint if exists user_store_size_check;
alter table user_store add constraint user_store_size_check
  check (pg_column_size(value) <= case when key = 'ink' then 4194304 else 1048576 end);

-- Check: the keys and the limits.
select conname, pg_get_constraintdef(oid) from pg_constraint
 where conrelid = 'user_store'::regclass and contype = 'c' order by conname;
