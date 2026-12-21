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

select schemaname, tablename from pg_publication_tables where pubname = 'supabase_realtime';
