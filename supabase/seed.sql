insert into allergens (code, name) values
  ('peanuts', 'Peanuts'), ('tree_nuts', 'Tree nuts'), ('milk', 'Milk'),
  ('egg', 'Egg'), ('gluten', 'Gluten'), ('soy', 'Soy'), ('fish', 'Fish'),
  ('shellfish', 'Shellfish'), ('sesame', 'Sesame'), ('mustard', 'Mustard');

insert into categories (name, slug, sort_order) values
  ('Starters', 'starters', 1),
  ('Mains', 'mains', 2),
  ('Desserts', 'desserts', 3);

insert into dining_tables (table_number)
select generate_series(1, 12);

insert into menu_items
  (category_id, name, slug, description, price_paise, ingredients, is_veg, allergens_confirmed, prep_minutes, sort_order)
select c.id, v.name, v.slug, v.description, v.price, v.ingredients, v.is_veg, true, v.prep, v.sort
from (values
  ('starters', 'Smoked Paneer Tikka', 'smoked-paneer-tikka', 'Charred cottage cheese in a hung curd marinade, mint chutney.', 34900, array['paneer','hung curd','bell pepper','mustard oil','mint'], true, 15, 1),
  ('starters', 'Crispy Prawns', 'crispy-prawns', 'Rice-flour crusted prawns, curry leaf, lime aioli.', 42900, array['prawns','rice flour','curry leaf','lime','egg'], false, 12, 2),
  ('starters', 'Wild Mushroom Galouti', 'wild-mushroom-galouti', 'Melt-in-the-mouth mushroom patties on saffron ulte tawa paratha.', 32900, array['mushroom','cashew','saffron','ghee','flour'], true, 15, 3),
  ('mains', 'Butter Chicken Royale', 'butter-chicken-royale', 'Tandoor-roasted chicken in a slow-cooked tomato and cream gravy.', 52900, array['chicken','tomato','cream','butter','cashew','fenugreek'], false, 20, 1),
  ('mains', 'Slow Dal Makhani', 'slow-dal-makhani', 'Black lentils simmered for twelve hours with butter and cream.', 36900, array['black lentils','butter','cream','tomato','kidney beans'], true, 10, 2),
  ('mains', 'Lamb Rogan Josh', 'lamb-rogan-josh', 'Kashmiri chilli, slow-braised lamb shoulder, whole spices.', 62900, array['lamb','kashmiri chilli','yogurt','fennel','mustard oil'], false, 25, 3),
  ('mains', 'Truffle Mushroom Risotto', 'truffle-mushroom-risotto', 'Arborio rice, wild mushrooms, parmesan, truffle oil.', 48900, array['arborio rice','mushroom','parmesan','butter','truffle oil'], true, 20, 4),
  ('desserts', 'Dark Chocolate Fondant', 'dark-chocolate-fondant', 'Warm molten centre, vanilla bean cream.', 31900, array['dark chocolate','butter','egg','flour','cream'], true, 15, 1),
  ('desserts', 'Saffron Pistachio Kulfi', 'saffron-pistachio-kulfi', 'Slow-reduced milk, saffron, crushed pistachio.', 24900, array['milk','saffron','pistachio','cardamom'], true, 5, 2)
) as v(cat, name, slug, description, price, ingredients, is_veg, prep, sort)
join categories c on c.slug = v.cat;

insert into menu_item_allergens (menu_item_id, allergen_id, level)
select m.id, a.id, v.level::allergen_level
from (values
  ('smoked-paneer-tikka', 'milk', 'contains'),
  ('smoked-paneer-tikka', 'mustard', 'contains'),
  ('crispy-prawns', 'shellfish', 'contains'),
  ('crispy-prawns', 'egg', 'contains'),
  ('wild-mushroom-galouti', 'tree_nuts', 'contains'),
  ('wild-mushroom-galouti', 'milk', 'contains'),
  ('wild-mushroom-galouti', 'gluten', 'contains'),
  ('butter-chicken-royale', 'milk', 'contains'),
  ('butter-chicken-royale', 'tree_nuts', 'contains'),
  ('slow-dal-makhani', 'milk', 'contains'),
  ('lamb-rogan-josh', 'milk', 'contains'),
  ('lamb-rogan-josh', 'mustard', 'contains'),
  ('truffle-mushroom-risotto', 'milk', 'contains'),
  ('dark-chocolate-fondant', 'milk', 'contains'),
  ('dark-chocolate-fondant', 'egg', 'contains'),
  ('dark-chocolate-fondant', 'gluten', 'contains'),
  ('saffron-pistachio-kulfi', 'milk', 'contains'),
  ('saffron-pistachio-kulfi', 'tree_nuts', 'contains')
) as v(item_slug, allergen_code, level)
join menu_items m on m.slug = v.item_slug
join allergens a on a.code = v.allergen_code;