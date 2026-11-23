"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MenuItemCard } from "@/components/ui/MenuItemCard";
import { saveMenuItem } from "@/app/(staff)/admin/menu/actions";
import { ImageField } from "@/components/admin/ImageField";

type Level = "none" | "contains" | "may_contain";

export type AllergenOption = { id: string; name: string };
export type CategoryOption = { id: string; name: string };

export type FormInitial = {
  id: string | null;
  categoryId: string;
  name: string;
  description: string;
  imageUrl: string | null;
  priceRupees: string;
  isVeg: boolean;
  prepMinutes: string;
  ingredients: string;
  isActive: boolean;
  isAvailable: boolean;
  sortOrder: string;
  allergensConfirmed: boolean;
  levels: Record<string, Level>;
};

function parseIngredients(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of text.split(/[\n,]+/)) {
    const value = part.trim();
    if (value && !seen.has(value.toLowerCase())) {
      seen.add(value.toLowerCase());
      out.push(value);
    }
  }
  return out;
}

const inputClass =
  "mt-1 min-h-[var(--tap-min)] w-full rounded-btn border border-line bg-canvas px-3";

export function MenuItemForm({
  initial,
  categories,
  allergens,
}: {
  initial: FormInitial;
  categories: CategoryOption[];
  allergens: AllergenOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [imageUrl, setImageUrl] = useState<string | null>(initial.imageUrl);
  const [priceRupees, setPriceRupees] = useState(initial.priceRupees);
  const [isVeg, setIsVeg] = useState(initial.isVeg);
  const [prepMinutes, setPrepMinutes] = useState(initial.prepMinutes);
  const [ingredients, setIngredients] = useState(initial.ingredients);
  const [isActive, setIsActive] = useState(initial.isActive);
  const [isAvailable, setIsAvailable] = useState(initial.isAvailable);
  const [sortOrder, setSortOrder] = useState(initial.sortOrder);
  const [levels, setLevels] = useState(initial.levels);
  const [confirmed, setConfirmed] = useState(initial.allergensConfirmed);

  const parsedPrice = /^\d{1,5}(\.\d{1,2})?$/.test(priceRupees.trim())
    ? Math.round(parseFloat(priceRupees) * 100)
    : 0;

  const previewAllergens = allergens
    .filter((a) => (levels[a.id] ?? "none") !== "none")
    .map((a) => ({
      name: a.name,
      level: levels[a.id] as "contains" | "may_contain",
    }));

  function submit() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await saveMenuItem({
          id: initial.id,
          categoryId,
          name,
          description,
          imageUrl,
          priceRupees,
          isVeg,
          prepMinutes: Number(prepMinutes),
          ingredients: parseIngredients(ingredients),
          isActive,
          isAvailable,
          sortOrder: Number(sortOrder),
          allergensConfirmed: confirmed,
          allergens: allergens
            .filter((a) => (levels[a.id] ?? "none") !== "none")
            .map((a) => ({
              allergenId: a.id,
              level: levels[a.id] as "contains" | "may_contain",
            })),
        });

        if (result.ok) {
          router.push("/admin/menu");
          router.refresh();
        } else {
          setError(result.message);
        }
      } catch {
        setError("Could not reach the server. Try again.");
      }
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <div className="space-y-5">
        <label className="block">
          <span className="text-sm font-medium">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium">Category</span>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className={inputClass}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium">Description</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={400}
            rows={3}
            className="mt-1 w-full rounded-btn border border-line bg-canvas p-3"
          />
        </label>

        <ImageField value={imageUrl} onChange={setImageUrl} />

        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className="text-sm font-medium">Price (rupees)</span>
            <input
              value={priceRupees}
              onChange={(e) => setPriceRupees(e.target.value)}
              inputMode="decimal"
              placeholder="349"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Prep time (minutes)</span>
            <input
              type="number"
              min={1}
              max={180}
              value={prepMinutes}
              onChange={(e) => setPrepMinutes(e.target.value)}
              className={inputClass}
            />
          </label>
        </div>

        <label className="block">
          <span className="text-sm font-medium">Ingredients</span>
          <span className="block text-xs text-muted">
            Separate with commas or new lines.
          </span>
          <textarea
            value={ingredients}
            onChange={(e) => {
              setIngredients(e.target.value);
              setConfirmed(false);
            }}
            rows={3}
            className="mt-1 w-full rounded-btn border border-line bg-canvas p-3"
          />
        </label>

        <fieldset className="rounded-card border border-line p-4">
          <legend className="px-2 text-sm font-medium">Allergens</legend>
          <ul className="grid gap-3 sm:grid-cols-2">
            {allergens.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3">
                <label htmlFor={`allergen-${a.id}`} className="text-sm">
                  {a.name}
                </label>
                <select
                  id={`allergen-${a.id}`}
                  value={levels[a.id] ?? "none"}
                  onChange={(e) => {
                    setLevels((prev) => ({ ...prev, [a.id]: e.target.value as Level }));
                    setConfirmed(false);
                  }}
                  className="min-h-[var(--tap-min)] rounded-btn border border-line bg-canvas px-2 text-sm"
                >
                  <option value="none">Not present</option>
                  <option value="contains">Contains</option>
                  <option value="may_contain">May contain (traces)</option>
                </select>
              </li>
            ))}
          </ul>

          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-btn bg-raised p-3">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-1 size-5 accent-brand"
            />
            <span className="text-sm">
              <strong>Allergen information checked and correct.</strong> Tick
              this only after checking every ingredient. Any change to
              ingredients or allergens unticks it. Unconfirmed dishes show
              &quot;Allergen info not confirmed&quot; to guests.
            </span>
          </label>
          {!confirmed && (
            <p className="mt-3 flex items-center gap-2 text-sm text-s-preparing">
              <TriangleAlert aria-hidden className="size-4" />
              Guests will be told to ask staff about allergens for this dish.
            </p>
          )}
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex min-h-[var(--tap-min)] cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={isVeg}
              onChange={(e) => setIsVeg(e.target.checked)}
              className="size-5 accent-brand"
            />
            Vegetarian
          </label>
          <label className="flex min-h-[var(--tap-min)] cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="size-5 accent-brand"
            />
            Visible on menu
          </label>
          <label className="flex min-h-[var(--tap-min)] cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={isAvailable}
              onChange={(e) => setIsAvailable(e.target.checked)}
              className="size-5 accent-brand"
            />
            In stock
          </label>
        </div>

        <label className="block max-w-[200px]">
          <span className="text-sm font-medium">Sort order</span>
          <input
            type="number"
            min={0}
            max={999}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className={inputClass}
          />
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-btn border border-s-late/50 bg-s-late/10 p-3 text-sm"
          >
            {error}
          </p>
        )}

        <div className="flex gap-3">
          <Button size="lg" disabled={pending} onClick={submit}>
            {pending ? "Saving..." : initial.id ? "Save changes" : "Create item"}
          </Button>
          <Link
            href="/admin/menu"
            className="inline-flex min-h-[var(--tap-min)] items-center rounded-btn border border-line px-6"
          >
            Cancel
          </Link>
        </div>
      </div>

      <aside className="lg:sticky lg:top-6 lg:self-start">
        <p className="mb-3 text-sm font-medium text-muted">
          Preview as guests see it
        </p>
        <div data-surface="customer" className="rounded-card bg-canvas p-3">
          <MenuItemCard
            name={name.trim() || "Item name"}
            description={description.trim() || "Description"}
            pricePaise={parsedPrice}
            imageUrl={imageUrl}
            isVeg={isVeg}
            isAvailable={isAvailable}
            prepMinutes={Number(prepMinutes) || 15}
            ingredients={parseIngredients(ingredients)}
            allergens={previewAllergens}
            allergensConfirmed={confirmed}
          />
        </div>
      </aside>
    </div>
  );
}