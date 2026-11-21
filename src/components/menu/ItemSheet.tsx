"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Clock, Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AllergenTag, AllergenUnconfirmed } from "@/components/ui/AllergenTag";
import { VegMark } from "@/components/ui/MenuItemCard";
import { formatPrice } from "@/lib/format";
import type { MenuItemData } from "@/components/menu/MenuView";

function SheetBody({
  item,
  onClose,
  onAdd,
}: {
  item: MenuItemData;
  onClose: () => void;
  onAdd: (item: MenuItemData, quantity: number, note: string) => void;
}) {
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");

  return (
    <div className="max-h-[92dvh] overflow-y-auto rounded-t-card border border-line bg-surface">
      <div className="relative aspect-[16/10] w-full bg-raised">
        {item.imageUrl ? (
          <Image
            src={item.imageUrl}
            alt={item.name}
            fill
            sizes="448px"
            className="object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center font-display text-6xl text-brand/60">
            {item.name.charAt(0)}
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full bg-black/70 text-white"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>

      <div className="space-y-5 p-5">
        <div>
          <div className="flex items-center gap-2">
            <VegMark isVeg={item.isVeg} />
            <h2 className="font-display text-2xl leading-tight">{item.name}</h2>
          </div>
          <div className="mt-2 flex items-center gap-3 text-sm">
            <span className="font-medium text-brand">
              {formatPrice(item.pricePaise)}
            </span>
            <span className="inline-flex items-center gap-1 text-muted">
              <Clock aria-hidden className="size-3.5" />
              {item.prepMinutes} min
            </span>
          </div>
          <p className="mt-3 text-sm text-muted">{item.description}</p>
        </div>

        {item.ingredients.length > 0 && (
          <div>
            <h3 className="text-sm font-medium">Ingredients</h3>
            <p className="mt-1 text-sm text-muted first-letter:uppercase">
              {item.ingredients.join(", ")}
            </p>
          </div>
        )}

        <div>
          <h3 className="text-sm font-medium">Allergens</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {!item.allergensConfirmed ? (
              <AllergenUnconfirmed />
            ) : item.allergens.length > 0 ? (
              item.allergens.map((a) => (
                <AllergenTag key={a.name} name={a.name} level={a.level} />
              ))
            ) : (
              <span className="text-sm text-muted">No declared allergens</span>
            )}
          </div>
        </div>

        <label className="block">
          <span className="text-sm font-medium">Note for kitchen</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={140}
            rows={2}
            placeholder="Less spicy, no onion..."
            className="mt-2 w-full rounded-btn border border-line bg-canvas p-3 text-sm placeholder:text-muted"
          />
        </label>

        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-btn border border-line">
            <button
              type="button"
              aria-label="Decrease quantity"
              disabled={quantity <= 1}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="flex size-12 items-center justify-center disabled:opacity-40"
            >
              <Minus aria-hidden className="size-4" />
            </button>
            <span className="w-8 text-center font-medium tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              disabled={quantity >= 20}
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              className="flex size-12 items-center justify-center disabled:opacity-40"
            >
              <Plus aria-hidden className="size-4" />
            </button>
          </div>
          <Button
            className="flex-1"
            size="lg"
            onClick={() => onAdd(item, quantity, note)}
          >
            Add to order {formatPrice(item.pricePaise * quantity)}
          </Button>
        </div>

        <p className="text-xs text-muted">
          Allergen information is provided by the restaurant. If you have a
          severe allergy, please tell your waiter.
        </p>
      </div>
    </div>
  );
}

export function ItemSheet({
  item,
  onClose,
  onAdd,
}: {
  item: MenuItemData | null;
  onClose: () => void;
  onAdd: (item: MenuItemData, quantity: number, note: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (item && !dialog.open) dialog.showModal();
    if (!item && dialog.open) dialog.close();
  }, [item]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto w-full max-w-md bg-transparent p-0 text-ink backdrop:bg-black/70"
    >
      {item && (
        <SheetBody key={item.id} item={item} onClose={onClose} onAdd={onAdd} />
      )}
    </dialog>
  );
}