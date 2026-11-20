import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { brand } from "@/lib/brand";
import { formatPrice } from "@/lib/format";

async function Menu() {
  const supabase = await createClient();

  const { data: categories, error } = await supabase
    .from("categories")
    .select("id, name, menu_items(id, name, price_paise, is_available)")
    .order("sort_order");

  if (error) {
    return (
      <p className="mt-8 rounded-card bg-s-late/20 p-4 text-s-late">
        Database error: {error.message}
      </p>
    );
  }

  return (
    <>
      {categories?.map((cat) => (
        <section key={cat.id} className="mt-10">
          <h2 className="font-display text-2xl">{cat.name}</h2>
          <ul className="mt-4 divide-y divide-line rounded-card border border-line bg-surface">
            {cat.menu_items.map((item) => (
              <li key={item.id} className="flex justify-between px-4 py-3">
                <span>{item.name}</span>
                <span className="text-brand">{formatPrice(item.price_paise)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="font-display text-4xl text-brand">{brand.name}</h1>
      <p className="mt-2 text-muted">{brand.tagline}</p>

      <Suspense fallback={<p className="mt-10 text-muted">Loading menu...</p>}>
        <Menu />
      </Suspense>
    </main>
  );
}