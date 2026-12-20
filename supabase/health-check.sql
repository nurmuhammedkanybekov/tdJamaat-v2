-- Health check: is everything the app needs in the database? Run it any time
-- (it changes nothing). Anything MISSING is listed first, with the file that
-- adds it. Keep this file up to date when the app starts using a new function.
with need(kind, name, file) as (values
  ('function', 'camp_board', 'camp-one-person2-2026-12.sql'),
  ('function', 'camp_me', 'camp-one-person2-2026-12.sql'),
  ('function', 'camp_person_log', 'camp-one-person2-2026-12.sql'),
  ('function', 'camp_person_key', 'camp-one-person2-2026-12.sql'),
  ('function', 'member_of_login', 'camp-one-person2-2026-12.sql'),
  ('function', 'camp_guest_name', 'camp-guest-names-2026-12.sql'),
  ('function', 'camp_requests', 'camp-2026-12.sql'),
  ('function', 'camp_can_see', 'camp-2026-12.sql'),
  ('function', 'camp_can_correct', 'camp-2026-12.sql'),
  ('function', 'my_earlier_store', 'one-person-2026-12.sql'),
  ('function', 'my_other_accounts', 'one-person-2026-12.sql'),
  ('function', 'my_captain', 'captain-rights-2026-12.sql'),
  ('function', 'person_captain_house', 'captain-gmail-2026-12.sql'),
  ('function', 'link_member_account', 'captain-gmail-2026-12.sql'),
  ('function', 'account_confirmed', 'member-link-fix2-2026-12.sql'),
  ('function', 'norm_email', 'member-link-fix-2026-12.sql'),
  ('function', 'jwt_role', 'captain-rights-2026-12.sql'),
  ('function', 'current_house_id', 'captain-rights-2026-12.sql'),
  ('function', 'member_account_states', 'member-link-fix2-2026-12.sql'),
  ('function', 'chat_photos', 'chat-photos-2026-12.sql'),
  ('function', 'delete_my_account', 'accounts-2026-11.sql'),
  ('function', 'hand_over_house', 'people-2026-12.sql'),
  ('function', 'jamaat_rows', 'jamaat-view-2026-11.sql'),
  ('function', 'month_together', 'together-2026-12.sql'),
  ('function', 'my_person', 'people-2026-12.sql'),
  ('function', 'results_version', 'results-version-2026-12.sql'),
  ('function', 'set_tazalyk_items', 'tazalyk-items-2026-12.sql'),
  ('function', 'set_week_dates', 'tazalyk-2026-11.sql'),
  ('function', 'staff_email', 'login-2026-12.sql'),
  ('function', 'start_new_season', 'seasons-2026-10.sql'),
  ('table', 'announcements', ''), ('table', 'audit_log', ''), ('table', 'camp_log', 'camp-2026-12.sql'),
  ('table', 'camp_people', 'camp-2026-12.sql'), ('table', 'camps', 'camp-2026-12.sql'), ('table', 'house_activity', ''),
  ('table', 'house_goals', ''), ('table', 'house_tazalyk', ''), ('table', 'houses', ''), ('table', 'member_accounts', 'members-2026-11.sql'),
  ('table', 'member_practice', ''), ('table', 'members', ''), ('table', 'memorization', ''), ('table', 'memorization_goals', ''),
  ('table', 'month_challenges', ''), ('table', 'plan_events', ''), ('table', 'season_settings', ''), ('table', 'seasons', ''),
  ('table', 'study_log', ''), ('table', 'tahajjud_rounds', ''), ('table', 'user_store', 'accounts-2026-11.sql'),
  ('table', 'weekly_metrics', ''), ('table', 'weeks', '')
)
select n.kind, n.name,
       case when n.kind = 'function' and exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = n.name) then 'ok'
            when n.kind = 'table' and exists (select 1 from information_schema.tables t where t.table_schema = 'public' and t.table_name = n.name) then 'ok'
            else 'MISSING' end as state,
       n.file
  from need n
 order by (case when n.kind = 'function' and exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = n.name) then 1
                when n.kind = 'table' and exists (select 1 from information_schema.tables t where t.table_schema = 'public' and t.table_name = n.name) then 1
                else 0 end), n.kind, n.name;
