"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { saveCategory } from "@/app/(staff)/admin/menu/actions";

export function CategoryRow({
  id,
  initialName,
  initialSort,
  initialActive,
}: {
  id: string | null;
  initialName: string;
  initialSort: number;
  initialActive: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [sort, setSort] = useState(String(initialSort));
  const [active, setActive] = useState(initialActive);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await saveCategory({
          id,
          name,
          sortOrder: Number(sort),
          isActive: active,
        });
        if (!result.ok) {
          setError(result.message);
          return;
        }
        if (id === null) {
          setName("");
          setSort("0");
          setActive(true);
        }
        router.refresh();
      } catch {
        setError("Could not reach the server. Try again.");
      }
    });
  }

  return (
    <div className="p-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[180px] flex-1">
          <span className="text-xs text-muted">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            className="mt-1 min-h-[var(--tap-min)] w-full rounded-btn border border-line bg-canvas px-3"
          />
        </label>
        <label className="w-24">
          <span className="text-xs text-muted">Sort</span>
          <input
            type="number"
            min={0}
            max={999}
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="mt-1 min-h-[var(--tap-min)] w-full rounded-btn border border-line bg-canvas px-3"
          />
        </label>
        <label className="flex min-h-[var(--tap-min)] cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="size-5 accent-brand"
          />
          Visible
        </label>
        <Button variant={id ? "secondary" : "primary"} disabled={pending} onClick={submit}>
          {pending ? "Saving..." : id ? "Save" : "Add category"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-s-late">
          {error}
        </p>
      )}
    </div>
  );
}