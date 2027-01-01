insert into houses (name, slug, display_order) values
  ('Mester', 'mester', 1),
  ('Damjanich', 'damjanich', 2),
  ('Pannonia', 'pannonia', 3),
  ('Baksai', 'baksai', 4),
  ('Dobozy', 'dobozy', 5);

insert into members (house_id, name, role, display_order)
select id, m.name, m.role, m.ord
from houses, (values
  ('Мүчө 1', 'imam', 1),
  ('Мүчө 2', 'zam', 2),
  ('Мүчө 3', 'member', 3),
  ('Мүчө 4', 'member', 4),
  ('Мүчө 5', 'member', 5),
  ('Мүчө 6', 'member', 6)
) as m(name, role, ord)
where houses.slug = 'mester';

insert into members (house_id, name, role, display_order)
select id, m.name, m.role, m.ord
from houses, (values
  ('Мүчө 1', 'imam', 1),
  ('Мүчө 2', 'zam', 2),
  ('Мүчө 3', 'member', 3),
  ('Мүчө 4', 'member', 4),
  ('Мүчө 5', 'member', 5),
  ('Мүчө 6', 'member', 6)
) as m(name, role, ord)
where houses.slug = 'damjanich';

insert into members (house_id, name, role, display_order)
select id, m.name, m.role, m.ord
from houses, (values
  ('Мүчө 1', 'imam', 1),
  ('Мүчө 2', 'zam', 2),
  ('Мүчө 3', 'member', 3),
  ('Мүчө 4', 'member', 4),
  ('Мүчө 5', 'member', 5),
  ('Мүчө 6', 'member', 6)
) as m(name, role, ord)
where houses.slug = 'pannonia';

insert into members (house_id, name, role, display_order)
select id, m.name, m.role, m.ord
from houses, (values
  ('Мүчө 1', 'imam', 1),
  ('Мүчө 2', 'zam', 2),
  ('Мүчө 3', 'member', 3),
  ('Мүчө 4', 'member', 4),
  ('Мүчө 5', 'member', 5),
  ('Мүчө 6', 'member', 6)
) as m(name, role, ord)
where houses.slug = 'baksai';

insert into members (house_id, name, role, display_order)
select id, m.name, m.role, m.ord
from houses, (values
  ('Мүчө 1', 'imam', 1),
  ('Мүчө 2', 'zam', 2),
  ('Мүчө 3', 'member', 3),
  ('Мүчө 4', 'member', 4),
  ('Мүчө 5', 'member', 5),
  ('Мүчө 6', 'member', 6)
) as m(name, role, ord)
where houses.slug = 'dobozy';

insert into weeks (week_number, start_date, end_date) values (1, null, null);
