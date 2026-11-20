import { Bell, Check, Flame, TriangleAlert, Utensils, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export type BadgeStatus =
  | "new"
  | "preparing"
  | "ready"
  | "late"
  | "served"
  | "cancelled";

const config: Record<BadgeStatus, { label: string; Icon: LucideIcon; cls: string }> = {
  new: { label: "New", Icon: Bell, cls: "border-s-new/40 bg-s-new/15 text-s-new" },
  preparing: { label: "Preparing", Icon: Flame, cls: "border-s-preparing/40 bg-s-preparing/15 text-s-preparing" },
  ready: { label: "Ready", Icon: Check, cls: "border-s-ready/40 bg-s-ready/15 text-s-ready" },
  late: { label: "Late", Icon: TriangleAlert, cls: "border-s-late/40 bg-s-late/15 text-s-late" },
  served: { label: "Served", Icon: Utensils, cls: "border-s-cancelled/40 bg-s-cancelled/15 text-muted" },
  cancelled: { label: "Cancelled", Icon: X, cls: "border-s-cancelled/40 bg-s-cancelled/15 text-muted" },
};

export function StatusBadge({
  status,
  size = "md",
}: {
  status: BadgeStatus;
  size?: "md" | "lg";
}) {
  const { label, Icon, cls } = config[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium",
        size === "lg" ? "px-4 py-2 text-lg" : "px-2.5 py-1 text-xs",
        cls
      )}
    >
      <Icon aria-hidden className={size === "lg" ? "size-5" : "size-3.5"} />
      {label}
    </span>
  );
}