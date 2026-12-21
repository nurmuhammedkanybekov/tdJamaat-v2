alter table tahajjud_rounds drop constraint if exists tahajjud_rounds_nights_check;
alter table tahajjud_rounds add constraint tahajjud_rounds_nights_check check (cardinality(nights) <= 92);

create or replace function prepare_tahajjud_round() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select m.house_id into new.house_id from members m where m.id = new.member_id;
  new.updated_at := now();
  new.nights := array(select distinct n from unnest(new.nights) n where n >= new.start and n < new.start + 92 order by n);
  return new;
end;
$$;

select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'tahajjud_rounds'::regclass and contype = 'c';
