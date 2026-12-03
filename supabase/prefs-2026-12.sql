-- tdJamaat — small choices that follow a personal account (Dec 2026).
-- Run after accounts-2026-11.sql. Safe to re-run.
--
-- user_store may now keep 'prefs': for now, the first steps on My Day (closed,
-- folded, done, put off). Closed once, they no longer come back on another
-- device or after signing in again.

alter table user_store drop constraint if exists user_store_key_check;
alter table user_store add constraint user_store_key_check
  check (key in ('zikr', 'practice', 'quran', 'tasbihat', 'city', 'calendar', 'prefs'));

-- Check: the keys allowed.
select pg_get_constraintdef(oid) from pg_constraint where conname = 'user_store_key_check';
