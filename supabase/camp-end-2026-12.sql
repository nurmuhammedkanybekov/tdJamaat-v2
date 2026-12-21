-- Balaton Camp: open through the 23rd; the admin sets when it ends
-- (an end time ahead counts until then). And the camp day by day, for the
-- results at the end.
create or replace function camp_open(c camps) returns boolean
language sql stable as $fn$
  select now() >= c.starts_at
     and (c.closed_at is null or now() < c.closed_at)
     and now() < ((c.last_day + 1)::timestamp at time zone 'Europe/Budapest');
$fn$;

update camps set last_day = '2026-12-23' where id = '7108754c-2222-4541-b6f1-24af50934940';

create or replace function camp_days(p_camp uuid)
returns table (day date, kind text, amount bigint)
language sql stable security definer set search_path = public as $fn$
  select (l.at at time zone 'Europe/Budapest')::date, l.kind, sum(l.amount)
    from camp_log l
   where l.camp_id = p_camp and camp_can_see(p_camp)
   group by 1, 2 order by 1, 2;
$fn$;
revoke all on function camp_days(uuid) from public, anon;
grant execute on function camp_days(uuid) to authenticated;

-- check
select name, first_day, last_day, closed_at from camps where id = '7108754c-2222-4541-b6f1-24af50934940';
select (at at time zone 'Europe/Budapest')::date as day, count(*) as entries
  from camp_log where camp_id = '7108754c-2222-4541-b6f1-24af50934940' group by 1 order by 1;
