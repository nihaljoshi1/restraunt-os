import { Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";

export type AllergenLevel = "contains" | "may_contain";

export function AllergenTag({
  name,
  level = "contains",
}: {
  name: string;
  level?: AllergenLevel;
}) {
  const contains = level === "contains";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium",
        contains
          ? "border-ink/60 bg-raised text-ink"
          : "border-dashed border-muted text-muted"
      )}
    >
      <TriangleAlert aria-hidden className="size-4" />
      <span className="sr-only">{contains ? "Contains" : "May contain"}</span>
      {name}
      {!contains && <span className="font-normal">(traces)</span>}
    </span>
  );
}

export function AllergenUnconfirmed() {
  return (
    <p className="inline-flex items-center gap-1.5 rounded-btn border border-dashed border-muted px-3 py-1.5 text-sm text-muted">
      <Info aria-hidden className="size-4" />
      Allergen info not confirmed. Please ask staff.
    </p>
  );
}