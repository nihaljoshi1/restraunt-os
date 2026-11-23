import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";
import {
  MenuItemForm,
  type FormInitial,
} from "@/components/admin/MenuItemForm";

export const metadata: Metadata = {
  title: "Edit menu item",
  robots: { index: false },
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ItemRow = {
  id: string;
  category_id: string;
  name: string;
  description: string;
  image_url: string | null;
  price_paise: number;
  ingredients: string[];
  is_veg: boolean;
  allergens_confirmed: boolean;
  is_available: boolean;
  is_active: boolean;
  prep_minutes: number;
  sort_order: number;
  menu_item_allergens: { allergen_id: string; level: "contains" | "may_contain" }[];
};

function rupees(paise: number): string {
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

async function EditContent({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(["owner"]);
  const { id } = await params;
  const isNew = id === "new";
  if (!isNew && !UUID_RE.test(id)) notFound();

  const supabase = await createClient();
  const [catsRes, allergensRes] = await Promise.all([
    supabase.from("categories").select("id, name").order("sort_order"),
    supabase.from("allergens").select("id, name").order("name"),
  ]);

  const categories = (catsRes.data ?? []) as { id: string; name: string }[];
  const allergens = (allergensRes.data ?? []) as { id: string; name: string }[];

  if (categories.length === 0) {
    return (
      <p className="text-muted">
        Create a category first on the{" "}
        <Link href="/admin/menu/categories" className="underline">
          Categories page
        </Link>
        .
      </p>
    );
  }

  let initial: FormInitial;

  if (isNew) {
    initial = {
      id: null,
      categoryId: categories[0].id,
      name: "",
      description: "",
      imageUrl: null,
      priceRupees: "",
      isVeg: true,
      prepMinutes: "15",
      ingredients: "",
      isActive: true,
      isAvailable: true,
      sortOrder: "0",
      allergensConfirmed: false,
      levels: {},
    };
  } else {
    const { data } = await supabase
      .from("menu_items")
      .select(
        `id, category_id, name, description, price_paise, image_url, ingredients, is_veg,
         allergens_confirmed, is_available, is_active, prep_minutes, sort_order,
         menu_item_allergens ( allergen_id, level )`
      )
      .eq("id", id)
      .maybeSingle();

    if (!data) notFound();
    const item = data as ItemRow;

    initial = {
      id: item.id,
      categoryId: item.category_id,
      name: item.name,
      description: item.description,
      priceRupees: rupees(item.price_paise),
      imageUrl: item.image_url,
      isVeg: item.is_veg,
      prepMinutes: String(item.prep_minutes),
      ingredients: item.ingredients.join(", "),
      isActive: item.is_active,
      isAvailable: item.is_available,
      sortOrder: String(item.sort_order),
      allergensConfirmed: item.allergens_confirmed,
      levels: Object.fromEntries(
        item.menu_item_allergens.map((l) => [l.allergen_id, l.level])
      ),
    };
  }

  return (
    <div>
      <Link href="/admin/menu" className="text-sm text-muted underline underline-offset-4">
        Back to menu
      </Link>
      <h1 className="mb-6 mt-1 text-3xl font-semibold">
        {isNew ? "New item" : "Edit item"}
      </h1>
      <MenuItemForm
        key={initial.id ?? "new"}
        initial={initial}
        categories={categories}
        allergens={allergens}
      />
    </div>
  );
}

export default function EditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="p-5">
      <Suspense fallback={<p className="text-muted">Loading...</p>}>
        <EditContent params={params} />
      </Suspense>
    </main>
  );
}