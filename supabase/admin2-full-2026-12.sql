-- tdJamaat: the second admin (Daniel, the jamaat's main person) gets
-- everything the admin has.
--
-- Run once in the Supabase SQL Editor, after update-2026-12.sql and
-- edits-2026-12.sql. From then on the 'admin2' account (his Google account,
-- or admin2@tdjamaat.internal) may do all the admin does: results, weeks,
-- accounts, seasons, settings, every chat, Тазалык and plans. He keeps his
-- own name, which only he changes. Safe to re-run.

-- Every rule that asks "is this the admin?" now says yes for him too.
create or replace function is_admin() returns boolean
language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'admin2'), false);
$$;

-- A recitation he writes down counts as heard, like the admin's.
create or replace function prepare_recitation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.house_id is null or tg_op = 'INSERT' then
    select m.house_id into new.house_id from members m where m.id = new.member_id;
  end if;
  if new.category = 'quran' then
    new.amount := new.ayah_to - new.ayah_from + 1;
  end if;
  if tg_op = 'INSERT' then
    new.created_by_role := writer_role();
    new.verified := new.created_by_role in ('admin', 'admin2', 'leader');
  elsif writer_role() not in ('admin', 'admin2', 'leader') then
    new.verified := old.verified;   -- only staff confirm
  end if;
  return new;
end;
$$;

-- Check: who counts as the admin now.
select email, raw_app_meta_data ->> 'role' as role from auth.users
where raw_app_meta_data ->> 'role' in ('admin', 'admin2');
