insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 1048576, array['image/jpeg'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.owner_save_menu_item(
  p_id uuid,
  p_data jsonb,
  p_allergens jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_base text;
  v_slug text;
  v_n integer := 1;
  v_ingredients text[];
  v_image text := nullif(p_data ->> 'image_url', '');
begin
  v_ingredients := array(
    select jsonb_array_elements_text(coalesce(p_data -> 'ingredients', '[]'::jsonb))
  );

  if p_id is null then
    v_base := trim(both '-' from regexp_replace(lower(p_data ->> 'name'), '[^a-z0-9]+', '-', 'g'));
    if v_base = '' then
      v_base := 'item';
    end if;

    v_slug := v_base;
    while exists (select 1 from menu_items where slug = v_slug) loop
      v_n := v_n + 1;
      v_slug := v_base || '-' || v_n;
    end loop;

    insert into menu_items (
      category_id, name, slug, description, price_paise, image_url, ingredients,
      is_veg, allergens_confirmed, is_available, is_active,
      prep_minutes, sort_order
    ) values (
      (p_data ->> 'category_id')::uuid,
      p_data ->> 'name',
      v_slug,
      coalesce(p_data ->> 'description', ''),
      (p_data ->> 'price_paise')::int,
      v_image,
      v_ingredients,
      (p_data ->> 'is_veg')::boolean,
      (p_data ->> 'allergens_confirmed')::boolean,
      (p_data ->> 'is_available')::boolean,
      (p_data ->> 'is_active')::boolean,
      (p_data ->> 'prep_minutes')::int,
      (p_data ->> 'sort_order')::int
    )
    returning id into v_id;
  else
    update menu_items
    set category_id = (p_data ->> 'category_id')::uuid,
        name = p_data ->> 'name',
        description = coalesce(p_data ->> 'description', ''),
        price_paise = (p_data ->> 'price_paise')::int,
        image_url = v_image,
        ingredients = v_ingredients,
        is_veg = (p_data ->> 'is_veg')::boolean,
        allergens_confirmed = (p_data ->> 'allergens_confirmed')::boolean,
        is_available = (p_data ->> 'is_available')::boolean,
        is_active = (p_data ->> 'is_active')::boolean,
        prep_minutes = (p_data ->> 'prep_minutes')::int,
        sort_order = (p_data ->> 'sort_order')::int
    where id = p_id
    returning id into v_id;

    if v_id is null then
      return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
    end if;
  end if;

  delete from menu_item_allergens where menu_item_id = v_id;

  insert into menu_item_allergens (menu_item_id, allergen_id, level)
  select v_id, (a ->> 'allergen_id')::uuid, (a ->> 'level')::allergen_level
  from jsonb_array_elements(coalesce(p_allergens, '[]'::jsonb)) as a;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke execute on function public.owner_save_menu_item(uuid, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.owner_save_menu_item(uuid, jsonb, jsonb)
  to service_role;

notify pgrst, 'reload schema';