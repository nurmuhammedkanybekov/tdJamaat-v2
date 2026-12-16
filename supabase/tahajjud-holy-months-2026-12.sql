-- The Tahajjud round now runs through the three holy months — from the first
-- of Rajab to the last night of Ramadan, about ninety days, seventy nights
-- wanted — instead of sixty days. The table kept only sixty days of nights a
-- round; this lets a round hold up to ninety-two. Safe to re-run.

alter table tahajjud_rounds drop constraint if exists tahajjud_rounds_nights_check;
alter table tahajjud_rounds add constraint tahajjud_rounds_nights_check check (cardinality(nights) <= 92);

create or replace function prepare_tahajjud_round() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select m.house_id into new.house_id from members m where m.id = new.member_id;
  new.updated_at := now();
  -- only nights within the round (the holy months: up to ninety-two days)
  new.nights := array(select distinct n from unnest(new.nights) n where n >= new.start and n < new.start + 92 order by n);
  return new;
end;
$$;

-- Check: the constraint and the function as they now are.
select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'tahajjud_rounds'::regclass and contype = 'c';
