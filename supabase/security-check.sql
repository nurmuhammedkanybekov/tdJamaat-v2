-- Security check (changes nothing). Every row it shows is something to look at:
--  * a table anyone could read or change because its row rules are off;
--  * a rule that lets someone not signed in add, change or delete.
select 'rules off' as problem, c.relname as table_name, '' as rule
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
union all
select 'visitor may write', p.tablename, p.policyname
  from pg_policies p
 where p.schemaname = 'public' and p.cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
   and (p.roles @> array['public']::name[] or p.roles @> array['anon']::name[])
 order by 1, 2;
