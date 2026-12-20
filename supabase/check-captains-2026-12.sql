-- Check: does the database see each house's captain as its captain when they
-- sign in with their own account? Changes nothing; the helper can be run by
-- nobody but the database owner.
create or replace function tmp_check_captains()
returns table (house text, captain text, login text, linked boolean, login_role text, answer text)
language plpgsql security definer set search_path = public, auth as $fn$
declare r record; v jsonb;
begin
  for r in
    select h.name as hn, m.name as mn, u.id as uid, u.raw_app_meta_data as am,
           coalesce(u.raw_app_meta_data ->> 'provider', '-') as prov,
           (a.user_id = u.id) as tied
      from members m
      join houses h on h.id = m.house_id
      left join member_accounts a on a.member_id = m.id
      left join auth.users u on norm_email(u.email) = norm_email(a.email)
     where m.role = 'imam' and coalesce(m.active, true)
  loop
    if r.uid is null then
      house := r.hn; captain := r.mn; login := 'none'; linked := false; login_role := null; answer := 'has not signed in';
      return next; continue;
    end if;
    perform set_config('request.jwt.claims', json_build_object('sub', r.uid::text, 'role', 'authenticated', 'app_metadata', r.am)::text, true);
    v := my_captain();
    house := r.hn; captain := r.mn; login := r.prov; linked := coalesce(r.tied, false);
    login_role := nullif(r.am ->> 'role', '');
    answer := case when v ->> 'house_id' is not null then 'captain of ' || (v ->> 'house_name') else 'NOT captain' end;
    return next;
  end loop;
end;
$fn$;
revoke all on function tmp_check_captains() from public, anon, authenticated;
select * from tmp_check_captains() order by house;
