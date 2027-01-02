-- Faster, with the same rights as before. Safe to run more than once.
-- 1. A policy that asks auth.uid() asks it again for every row. Wrapped in a select it is asked once for the whole question.
-- 2. A column that points to another table gets an index, so that lists and deletions do not read whole tables.
-- Nothing is added to or taken from what anyone may see or change. At the end it shows what it did.
begin;

create temporary table faster_report (what text, where_ text) on commit drop;

do $$
declare p record; q text; c text; bare constant text := '(?<!SELECT )auth\.(uid|jwt|role)\(\)';
begin
    for p in select schemaname, tablename, policyname, qual, with_check from pg_policies
             where schemaname = 'public' and (coalesce(qual, '') ~ bare or coalesce(with_check, '') ~ bare)
    loop
        q := regexp_replace(p.qual, bare, '(select auth.\1())', 'g');
        c := regexp_replace(p.with_check, bare, '(select auth.\1())', 'g');
        execute format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename)
            || case when q is not null then format(' using (%s)', q) else '' end
            || case when c is not null then format(' with check (%s)', c) else '' end;
        insert into faster_report values ('policy asks once', p.tablename || ': ' || p.policyname);
    end loop;
end $$;

do $$
declare f record;
begin
    for f in
        select c.conrelid::regclass as tbl, cl.relname, array_agg(a.attname order by k.n) as cols
        from pg_constraint c
        join pg_class cl on cl.oid = c.conrelid
        join pg_namespace n on n.oid = cl.relnamespace and n.nspname = 'public'
        cross join lateral unnest(c.conkey) with ordinality as k(att, n)
        join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.att
        where c.contype = 'f'
          and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indpred is null
                          and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] @> c.conkey)
        group by c.oid, c.conrelid, cl.relname
    loop
        execute format('create index if not exists %I on %s (%s)', left(f.relname || '_' || array_to_string(f.cols, '_') || '_fk', 63), f.tbl,
            (select string_agg(quote_ident(x), ', ') from unnest(f.cols) x));
        insert into faster_report values ('new index', f.relname || ' (' || array_to_string(f.cols, ', ') || ')');
    end loop;
end $$;

select * from faster_report order by 1, 2;
commit;
