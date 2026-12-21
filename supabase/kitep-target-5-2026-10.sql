update season_settings
set activity_targets = activity_targets || '{"КИТЕП": 5}'::jsonb,
    updated_at = now()
where id = 1;

update house_activity
set activity = jsonb_set(activity, '{КИТЕП,target}', '5'::jsonb),
    updated_at = now()
where activity ? 'КИТЕП'
  and (activity -> 'КИТЕП' ->> 'target')::numeric = 7;

select 'season default' as item, activity_targets ->> 'КИТЕП' as kitep_target
from season_settings where id = 1
union all
select h.name || ' — week ' || ha.week_number, ha.activity -> 'КИТЕП' ->> 'target'
from house_activity ha join houses h on h.id = ha.house_id
order by 1;
