"use client";

import { useState } from "react";
import Link from "next/link";
import { MenuItemCard } from "@/components/ui/MenuItemCard";
import { Button } from "@/components/ui/Button";
import type { AllergenLevel } from "@/components/ui/AllergenTag";
import { ItemSheet } from "@/components/menu/ItemSheet";
import { useCart } from "@/components/cart/CartProvider";
import { formatPrice } from "@/lib/format";

export type MenuItemData = {
  id: string;
  name: string;
  description: string;
  pricePaise: number;
  imageUrl: string | null;
  ingredients: string[];
  isVeg: boolean;
  allergensConfirmed: boolean;
  isAvailable: boolean;
  prepMinutes: number;
  allergens: { name: string; level: AllergenLevel }[];
};

export type MenuCategory = {
  id: string;
  name: string;
  slug: string;
  items: MenuItemData[];
};

export function MenuView({ categories }: { categories: MenuCategory[] }) {
  const [vegOnly, setVegOnly] = useState(false);
  const [selected, setSelected] = useState<MenuItemData | null>(null);
  const { ready, itemCount, subtotalPaise, addItem } = useCart();

  const visible = categories
    .map((c) => ({
      ...c,
      items: vegOnly ? c.items.filter((i) => i.isVeg) : c.items,
    }))
    .filter((c) => c.items.length > 0);

  const showBar = ready && itemCount > 0;

  return (
    <div>
      <div className="sticky top-0 z-10 border-b border-line bg-canvas/95 backdrop-blur">
        <nav
          aria-label="Menu categories"
          className="flex gap-2 overflow-x-auto px-4 pt-3"
        >
          {visible.map((c) => (
            <a
              key={c.id}
              href={`#${c.slug}`}
              className="shrink-0 rounded-full border border-line bg-surface px-4 py-2 text-sm hover:bg-raised"
            >
              {c.name}
            </a>
          ))}
        </nav>

        <label className="flex min-h-[var(--tap-min)] cursor-pointer items-center gap-3 px-4 text-sm">
          <input
            type="checkbox"
            checked={vegOnly}
            onChange={(e) => setVegOnly(e.target.checked)}
            className="size-5 accent-brand"
          />
          Veg only
        </label>
      </div>

      <div className={showBar ? "px-4 pb-32" : "px-4 pb-16"}>
        {visible.length === 0 && (
          <p className="mt-10 text-center text-muted">Nothing to show.</p>
        )}

        {visible.map((c) => (
          <section key={c.id} id={c.slug} className="mt-8">
            <h2 className="font-display text-2xl">{c.name}</h2>
            <div className="mt-4 space-y-4">
              {c.items.map((item) => (
                <MenuItemCard
                  key={item.id}
                  name={item.name}
                  description={item.description}
                  pricePaise={item.pricePaise}
                  imageUrl={item.imageUrl}
                  isVeg={item.isVeg}
                  isAvailable={item.isAvailable}
                  prepMinutes={item.prepMinutes}
                  ingredients={item.ingredients}
                  allergens={item.allergens}
                  allergensConfirmed={item.allergensConfirmed}
                  action={<Button onClick={() => setSelected(item)}>Add</Button>}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <ItemSheet
        item={selected}
        onClose={() => setSelected(null)}
        onAdd={(item, quantity, note) => {
          addItem({
            menuItemId: item.id,
            name: item.name,
            pricePaise: item.pricePaise,
            quantity,
            note,
          });
          setSelected(null);
        }}
      />

      {showBar && (
        <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Link
            href="/order"
            className="flex min-h-[var(--tap-min)] items-center justify-between rounded-btn bg-brand px-5 font-medium text-brand-fg shadow-lg shadow-black/50"
          >
            <span>View order ({itemCount})</span>
            <span>{formatPrice(subtotalPaise)}</span>
          </Link>
        </div>
      )}
    </div>
  );
}