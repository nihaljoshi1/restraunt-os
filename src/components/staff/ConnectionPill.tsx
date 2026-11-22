import { Loader, Wifi, WifiOff } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ConnectionState } from "@/components/staff/useStaffRealtime";

export function ConnectionPill({ state }: { state: ConnectionState }) {
  const config = {
    live: { label: "Live", Icon: Wifi, cls: "border-s-ready/60 text-s-ready" },
    connecting: {
      label: "Connecting",
      Icon: Loader,
      cls: "border-s-preparing/60 text-s-preparing",
    },
    offline: {
      label: "Offline",
      Icon: WifiOff,
      cls: "border-s-late/60 text-s-late",
    },
  }[state];
  const Icon = config.Icon;

  return (
    <span
      role="status"
      className={cn(
        "inline-flex min-h-[var(--tap-min)] items-center gap-2 rounded-full border px-4 font-medium",
        config.cls
      )}
    >
      <Icon aria-hidden className="size-5" />
      {config.label}
    </span>
  );
}