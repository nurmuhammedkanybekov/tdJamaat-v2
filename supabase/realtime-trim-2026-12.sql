-- Realtime: keep only what the app still listens to (December 2026).
--
-- The chats were taken out of the app (docs/CHATS-ARCHIVE.md). Their tables
-- were still in Supabase's Realtime publication, so every change to them was
-- still read from the database log and checked by the Realtime server, which
-- writes its own logs. Now only `announcements` stays live (the news page
-- and notifications). Nothing is deleted: the tables and their rows stay.
-- Safe to re-run. To bring a table back:
--   alter publication supabase_realtime add table public.<name>;

do $$
declare r record;
begin
  for r in
    select schemaname, tablename from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename <> 'announcements'
  loop
    execute format('alter publication supabase_realtime drop table %I.%I', r.schemaname, r.tablename);
    raise notice 'Realtime off: %.%', r.schemaname, r.tablename;
  end loop;
end $$;

-- Check: what is still live (should be only announcements).
select schemaname, tablename from pg_publication_tables where pubname = 'supabase_realtime';
