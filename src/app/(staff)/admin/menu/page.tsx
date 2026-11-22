import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { EyeOff, TriangleAlert, Ban } from "lucide-react";
import { requireStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/format";
import { Card } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Menu management",
  robots: { index: false },
};

type ItemRow = {
  id: string;
  name: string;
  price_paise: number;
  is_veg: boolean;
  is_active: boolean;
  is_available: boolean;
  allergens_confirmed: boolean;
  sort_order: number;
};

type CategoryRow = {
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  menu_items: ItemRow[];
};

function Flag({
  Icon,
  children,
  tone,
}: {
  Icon: typeof EyeOff;
  children: string;
  tone: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${tone}`}
    >
      <Icon aria-hidden className="size-3.5" />
      {children}
    </span>
  );
}

async function MenuAdminContent() {
  await requireStaff(["owner"]);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select(
      `id, name, sort_order, is_active,
       menu_items ( id, name, price_paise, is_veg, is_active, is_available,
                    allergens_confirmed, sort_order )`
    )
    .order("sort_order");

  const categories = (data ?? []) as CategoryRow[];
  const unconfirmed = categories
    .flatMap((c) => c.menu_items)
    .filter((i) => i.is_active && !i.allergens_confirmed).length;

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Menu</h1>
        <div className="flex gap-3">
          <Link
            href="/admin/menu/categories"
            className="inline-flex min-h-[var(--tap-min)] items-center rounded-btn border border-line px-5"
          >
            Categories
          </Link>
          <Link
            href="/admin/menu/new"
            className="inline-flex min-h-[var(--tap-min)] items-center rounded-btn bg-brand px-5 font-semibold text-brand-fg"
          >
            New item
          </Link>
        </div>
      </header>

      {unconfirmed > 0 && (
        <p
          role="status"
          className="mb-6 flex items-center gap-2 rounded-btn border border-s-preparing/60 bg-s-preparing/10 p-3 text-sm"
        >
          <TriangleAlert aria-hidden className="size-4 shrink-0" />
          {unconfirmed} visible {unconfirmed === 1 ? "item has" : "items have"}{" "}
          unconfirmed allergen information. Guests are told to ask staff.
        </p>
      )}

      {error && (
        <p className="mb-6 rounded-btn border border-s-late/50 bg-s-late/10 p-3">
          Could not load the menu: {error.message}
        </p>
      )}

      <div className="space-y-8">
        {categories.map((cat) => (
          <section key={cat.id}>
            <h2 className="flex items-center gap-3 text-xl font-semibold">
              {cat.name}
              {!cat.is_active && (
                <Flag Icon={EyeOff} tone="border-line text-muted">
                  Category hidden
                </Flag>
              )}
            </h2>
            <Card className="mt-3 divide-y divide-line">
              {[...cat.menu_items]
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((item) => (
                  <Link
                    key={item.id}
                    href={`/admin/menu/${item.id}`}
                    prefetch={false}
                    className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-raised"
                  >
                    <div>
                      <p className="font-medium">{item.name}</p>
                      <p className="text-sm text-muted">
                        {formatPrice(item.price_paise)} -{" "}
                        {item.is_veg ? "Veg" : "Non-veg"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {!item.is_active && (
                        <Flag Icon={EyeOff} tone="border-line text-muted">
                          Hidden
                        </Flag>
                      )}
                      {!item.is_available && (
                        <Flag Icon={Ban} tone="border-line text-muted">
                          Sold out
                        </Flag>
                      )}
                      {!item.allergens_confirmed && (
                        <Flag
                          Icon={TriangleAlert}
                          tone="border-s-preparing/60 text-s-preparing"
                        >
                          Allergens unconfirmed
                        </Flag>
                      )}
                    </div>
                  </Link>
                ))}
              {cat.menu_items.length === 0 && (
                <p className="p-4 text-muted">No items yet</p>
              )}
            </Card>
          </section>
        ))}
      </div>
    </div>
  );
}

export default function MenuAdminPage() {
  return (
    <main className="p-5">
      <Suspense fallback={<p className="text-muted">Loading...</p>}>
        <MenuAdminContent />
      </Suspense>
    </main>
  );
}