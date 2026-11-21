"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { setItemAvailability } from "@/app/(staff)/kitchen/actions";

export type AvailabilityItem = {
  id: string;
  name: string;
  category: string;
  isAvailable: boolean;
};

export function AvailabilityPanel({
  items,
  open,
  onClose,
  disabled,
}: {
  items: AvailabilityItem[];
  open: boolean;
  onClose: () => void;
  disabled: boolean;
}) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const needle = query.trim().toLowerCase();
  const filtered = items.filter((i) => i.name.toLowerCase().includes(needle));
  const soldOut = items.filter((i) => !i.isAvailable).length;

  async function toggle(item: AvailabilityItem) {
    setError(null);
    setPendingId(item.id);
    try {
      const result = await setItemAvailability(item.id, !item.isAvailable);
      if (!result.ok) setError(result.message);
      router.refresh();
    } catch {
      setError("Connection problem. Try again.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="fixed inset-0 m-auto h-[85dvh] w-full max-w-lg bg-transparent p-0 text-ink backdrop:bg-black/70"
    >
      <div className="flex h-full flex-col rounded-card border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line p-5">
          <div>
            <h2 className="text-xl font-semibold">Menu availability</h2>
            <p className="text-sm text-muted">{soldOut} sold out</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-12 items-center justify-center rounded-full bg-raised"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>

        <div className="p-5 pb-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search items"
            className="min-h-[var(--tap-min)] w-full rounded-btn border border-line bg-canvas px-3"
          />
          {error && (
            <p role="alert" className="mt-3 text-sm text-s-late">
              {error}
            </p>
          )}
          {disabled && (
            <p className="mt-3 text-sm text-muted">
              Offline. Changes are disabled until the connection returns.
            </p>
          )}
        </div>

        <ul className="flex-1 divide-y divide-line overflow-y-auto px-5 pb-5">
          {filtered.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-lg">{item.name}</p>
                <p className="text-sm text-muted">
                  {item.category} -{" "}
                  {pendingId === item.id
                    ? "Saving..."
                    : item.isAvailable
                      ? "Available"
                      : "Sold out"}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={item.isAvailable}
                aria-label={`${item.name} available`}
                disabled={disabled || pendingId === item.id}
                onClick={() => toggle(item)}
                className={cn(
                  "relative h-9 w-16 shrink-0 rounded-full border transition disabled:opacity-50",
                  item.isAvailable
                    ? "border-s-ready bg-s-ready/30"
                    : "border-line bg-raised"
                )}
              >
                <span
                  className={cn(
                    "absolute top-1 size-7 rounded-full bg-ink transition-all",
                    item.isAvailable ? "left-8" : "left-1"
                  )}
                />
              </button>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="py-6 text-center text-muted">No matching items</li>
          )}
        </ul>
      </div>
    </dialog>
  );
}