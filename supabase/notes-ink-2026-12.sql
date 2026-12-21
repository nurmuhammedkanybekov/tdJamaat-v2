alter table user_store drop constraint if exists user_store_key_check;
alter table user_store add constraint user_store_key_check
  check (key in ('zikr', 'practice', 'quran', 'tasbihat', 'city', 'calendar', 'prefs', 'ink'));

alter table user_store drop constraint if exists user_store_value_check;
alter table user_store drop constraint if exists user_store_size_check;
alter table user_store add constraint user_store_size_check
  check (pg_column_size(value) <= case when key = 'ink' then 4194304 else 1048576 end);

select conname, pg_get_constraintdef(oid) from pg_constraint
 where conrelid = 'user_store'::regclass and contype = 'c' order by conname;
