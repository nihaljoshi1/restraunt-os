import { cacheLife } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

export type SignatureDish = {
  id: string;
  name: string;
  description: string;
  pricePaise: number;
  imageUrl: string | null;
  isVeg: boolean;
};

type CategoryRel = { name: string; sort_order: number };
type Row = {
  id: string;
  name: string;
  description: string;
  price_paise: number;
  image_url: string | null;
  is_veg: boolean;
  sort_order: number;
  categories: CategoryRel | CategoryRel[] | null;
};

function categoryOf(row: Row): CategoryRel {
  const c = Array.isArray(row.categories) ? row.categories[0] : row.categories;
  return c ?? { name: "", sort_order: 999 };
}

// Cached for a few minutes, so the home page is served without touching the
// database on every visit. Menu edits appear within a few minutes.
export async function getSignatureDishes(limit = 3): Promise<SignatureDish[]> {
  "use cache";
  cacheLife("minutes");

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("menu_items")
    .select(
      "id, name, description, price_paise, image_url, is_veg, sort_order, categories!inner ( name, sort_order )"
    )
    .eq("is_available", true);

  if (error || !data) {
    console.error("getSignatureDishes failed", error);
    return [];
  }

  const sorted = (data as Row[]).sort(
    (a, b) =>
      categoryOf(a).sort_order - categoryOf(b).sort_order ||
      a.sort_order - b.sort_order
  );

  // Dishes with a photo first, so the section looks its best
  const withPhoto = sorted.filter((r) => r.image_url);
  const withoutPhoto = sorted.filter((r) => !r.image_url);

  return [...withPhoto, ...withoutPhoto].slice(0, limit).map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    pricePaise: r.price_paise,
    imageUrl: r.image_url,
    isVeg: r.is_veg,
  }));
}