-- Camp board: each row also says which member of the roster it is (null for
-- a guest), so a person's page in the results can show their place in the
-- camp. Run after camp-2026-12.sql. Safe to run again.

drop function if exists camp_board(uuid);
create function camp_board(p_camp uuid)
returns table (user_id uuid, member_id uuid, name text, house_name text, guest boolean, totals jsonb, last_at timestamptz)
language sql stable security definer set search_path = public as $fn$
  select p.user_id, p.member_id, p.name, h.name, p.member_id is null,
         coalesce((select jsonb_object_agg(k.kind, greatest(k.n, 0))
                     from (select l.kind, sum(l.amount) as n from camp_log l
                            where l.camp_id = p.camp_id and l.user_id = p.user_id group by l.kind) k), '{}'::jsonb),
         (select max(l.at) from camp_log l where l.camp_id = p.camp_id and l.user_id = p.user_id)
    from camp_people p
    left join houses h on h.id = p.house_id
   where p.camp_id = p_camp and p.status = 'in' and camp_can_see(p_camp);
$fn$;
revoke all on function camp_board(uuid) from public, anon;
grant execute on function camp_board(uuid) to authenticated;

select 'ok' as camp_board;
