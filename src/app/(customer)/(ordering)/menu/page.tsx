import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSession } from "@/lib/session";
import { brand } from "@/lib/brand";
import { MenuView, type MenuCategory } from "@/components/menu/MenuView";
import { CallWaiterButton } from "@/components/customer/CallWaiterButton";

export const metadata: Metadata = {
  title: "Menu",
  robots: { index: false },
};

type RawAllergenLink = {
  level: "contains" | "may_contain";
  allergens: { name: string } | { name: string }[] | null;
};

function allergenName(link: RawAllergenLink): string | null {
  const a = Array.isArray(link.allergens) ? link.allergens[0] : link.allergens;
  return a ? a.name : null;
}

async function MenuContent() {
  const session = await getCurrentSession();

  if (!session) {
    return (
      <p className="px-6 py-16 text-center text-muted">
        No active session. Please scan the QR code on your table.
      </p>
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select(
      `id, name, slug, sort_order,
       menu_items (
         id, name, description, price_paise, image_url, ingredients,
         is_veg, allergens_confirmed, is_available, prep_minutes, sort_order,
         menu_item_allergens ( level, allergens ( name ) )
       )`
    )
    .order("sort_order");

  if (error) {
    return (
      <p className="m-6 rounded-card bg-s-late/20 p-4 text-s-late">
        Could not load the menu. Please ask staff for help.
      </p>
    );
  }

  const categories: MenuCategory[] = (data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    items: [...(c.menu_items ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({
        id: i.id,
        name: i.name,
        description: i.description,
        pricePaise: i.price_paise,
        imageUrl: i.image_url,
        ingredients: i.ingredients ?? [],
        isVeg: i.is_veg,
        allergensConfirmed: i.allergens_confirmed,
        isAvailable: i.is_available,
        prepMinutes: i.prep_minutes,
        allergens: ((i.menu_item_allergens ?? []) as RawAllergenLink[]).flatMap(
          (link) => {
            const name = allergenName(link);
            return name ? [{ name, level: link.level }] : [];
          }
        ),
      })),
  }));

  return (
    <>
      <header className="flex items-center justify-between px-6 py-2">
        <span className="font-display text-xl text-brand">{brand.name}</span>
        <div className="flex items-center gap-3 text-sm">
          <Link
            href="/orders"
            className="inline-flex min-h-[var(--tap-min)] items-center underline underline-offset-4"
          >
            My orders
          </Link>
          <span className="text-muted">Table {session.tableNumber}</span>
          <CallWaiterButton />
        </div>
      </header>

      <MenuView categories={categories} />

      <footer className="px-6 pb-12 text-xs text-muted">
        <p>
          Allergen information is provided by the restaurant and may be
          incomplete. If you have a severe allergy, please tell your waiter
          before ordering.
        </p>
        <p className="mt-2">{brand.demoNotice}</p>
      </footer>
    </>
  );
}

export default function MenuPage() {
  return (
    <main className="mx-auto max-w-md">
      <Suspense fallback={<p className="px-6 py-16 text-muted">Loading menu...</p>}>
        <MenuContent />
      </Suspense>
    </main>
  );
}