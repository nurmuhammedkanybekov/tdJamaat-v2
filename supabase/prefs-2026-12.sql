alter table user_store drop constraint if exists user_store_key_check;
alter table user_store add constraint user_store_key_check
  check (key in ('zikr', 'practice', 'quran', 'tasbihat', 'city', 'calendar', 'prefs'));

select pg_get_constraintdef(oid) from pg_constraint where conname = 'user_store_key_check';
