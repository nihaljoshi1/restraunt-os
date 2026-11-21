"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Loader,
  MessageSquare,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Timer } from "@/components/ui/Timer";
import { cn } from "@/lib/cn";
import {
  getServerTime,
  transitionOrder,
  type OrderAction,
} from "@/app/(staff)/kitchen/actions";
import {
  AvailabilityPanel,
  type AvailabilityItem,
} from "@/components/kitchen/AvailabilityPanel";
import {
  useKitchenRealtime,
  type ConnectionState,
} from "@/components/kitchen/useKitchenRealtime";
import { playChime } from "@/components/kitchen/sound";

export type KitchenOrder = {
  id: string;
  orderNumber: number;
  status: "placed" | "accepted" | "preparing" | "ready";
  tableNumber: number | null;
  notes: string | null;
  placedAt: string;
  acceptedAt: string | null;
  readyAt: string | null;
  items: { id: string; name: string; quantity: number; notes: string | null }[];
};

type Column = "new" | "preparing" | "ready";

function ConnectionPill({ state }: { state: ConnectionState }) {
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

function OrderCard({
  order,
  column,
  disabled,
  offsetMs,
}: {
  order: KitchenOrder;
  column: Column;
  disabled: boolean;
  offsetMs: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmingReject, setConfirmingReject] = useState(false);

  const since =
    column === "new"
      ? order.placedAt
      : column === "preparing"
        ? (order.acceptedAt ?? order.placedAt)
        : (order.readyAt ?? order.placedAt);
  const [warn, late] =
    column === "new" ? [2, 5] : column === "preparing" ? [10, 20] : [3, 6];
  const blocked = pending || disabled;

  function run(action: OrderAction) {
    setError(null);
    setConfirmingReject(false);
    startTransition(async () => {
      try {
        const result = await transitionOrder(order.id, action);
        if (!result.ok) setError(result.message);
        router.refresh();
      } catch {
        setError("Connection problem. Try again.");
      }
    });
  }

  return (
    <Card className={cn("p-5", column === "new" && "ring-2 ring-s-new")}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-5xl font-semibold tabular-nums">#{order.orderNumber}</p>
          <p className="mt-1 text-2xl">Table {order.tableNumber ?? "?"}</p>
        </div>
        <Timer
          since={since}
          warnAfterMin={warn}
          lateAfterMin={late}
          size="lg"
          offsetMs={offsetMs}
        />
      </div>

      <ul className="mt-5 space-y-3 text-xl">
        {order.items.map((item) => (
          <li key={item.id}>
            <span className="font-semibold tabular-nums">{item.quantity}x</span>{" "}
            {item.name}
            {item.notes && (
              <span className="mt-1 flex items-start gap-2 rounded-btn bg-raised px-3 py-1.5 text-base">
                <MessageSquare aria-hidden className="mt-0.5 size-4 shrink-0" />
                {item.notes}
              </span>
            )}
          </li>
        ))}
      </ul>

      {order.notes && (
        <p className="mt-4 rounded-btn bg-raised px-3 py-2">
          Order note: {order.notes}
        </p>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-s-late">
          {error}
        </p>
      )}

      <div className="mt-6 flex gap-3">
        {column === "new" && (
          <>
            <Button
              size="lg"
              className="flex-1"
              disabled={blocked}
              onClick={() => run("accept")}
            >
              Accept
            </Button>
            {!confirmingReject ? (
              <Button
                variant="secondary"
                size="lg"
                disabled={blocked}
                onClick={() => setConfirmingReject(true)}
              >
                Reject
              </Button>
            ) : (
              <Button
                variant="danger"
                size="lg"
                disabled={blocked}
                onClick={() => run("cancel")}
              >
                Confirm reject
              </Button>
            )}
          </>
        )}
        {column === "preparing" && (
          <Button
            size="lg"
            className="w-full"
            disabled={blocked}
            onClick={() => run("ready")}
          >
            Mark ready
          </Button>
        )}
        {column === "ready" && (
          <Button
            size="lg"
            className="w-full"
            disabled={blocked}
            onClick={() => run("served")}
          >
            Mark served
          </Button>
        )}
      </div>
    </Card>
  );
}

function ColumnView({
  title,
  column,
  orders,
  disabled,
  offsetMs,
}: {
  title: string;
  column: Column;
  orders: KitchenOrder[];
  disabled: boolean;
  offsetMs: number;
}) {
  return (
    <section aria-label={title}>
      <h2 className="mb-4 text-lg font-semibold tracking-wide">
        {title} <span className="text-muted">({orders.length})</span>
      </h2>
      <div className="space-y-4">
        {orders.length === 0 && <p className="text-muted">No orders</p>}
        {orders.map((o) => (
          <OrderCard
            key={o.id}
            order={o}
            column={column}
            disabled={disabled}
            offsetMs={offsetMs}
          />
        ))}
      </div>
    </section>
  );
}

export function KitchenBoard({
  orders,
  menuItems,
}: {
  orders: KitchenOrder[];
  menuItems: AvailabilityItem[];
}) {
  const { state, online } = useKitchenRealtime();
  const [soundOn, setSoundOn] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [offsetMs, setOffsetMs] = useState(0);
  const audioRef = useRef<AudioContext | null>(null);
  const seenNew = useRef<Set<string> | null>(null);

  // Correct for a wrong device clock: offset = server time minus device time.
  useEffect(() => {
    let cancelled = false;

    async function sync() {
      try {
        const t0 = Date.now();
        const server = await getServerTime();
        const t1 = Date.now();
        if (!cancelled) setOffsetMs(server - (t0 + t1) / 2);
      } catch {
        // keep the previous offset
      }
    }

    sync();
    const id = setInterval(sync, 5 * 60_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  // Chime when a new order arrives (never on the first load).
  useEffect(() => {
    const current = orders.filter((o) => o.status === "placed").map((o) => o.id);
    const previous = seenNew.current;
    seenNew.current = new Set(current);
    if (!previous) return;

    const hasFresh = current.some((id) => !previous.has(id));
    if (hasFresh && soundOn && audioRef.current) playChime(audioRef.current);
  }, [orders, soundOn]);

  async function toggleSound() {
    if (soundOn) {
      setSoundOn(false);
      return;
    }
    try {
      audioRef.current ??= new AudioContext();
      await audioRef.current.resume();
      playChime(audioRef.current); // test chime
      setSoundOn(true);
    } catch {
      // audio unavailable on this device
    }
  }

  const disabled = !online;

  return (
    <div>
      {!online && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-card border-2 border-s-late bg-s-late/10 p-4 text-lg"
        >
          <WifiOff aria-hidden className="mt-1 size-6 shrink-0 text-s-late" />
          <p>
            <strong>Offline.</strong> This board shows the last known orders
            and may be out of date. Buttons are disabled until the connection
            returns.
          </p>
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <ConnectionPill state={state} />
        <Button variant="secondary" onClick={toggleSound} aria-pressed={soundOn}>
          {soundOn ? (
            <Volume2 aria-hidden className="size-5" />
          ) : (
            <VolumeX aria-hidden className="size-5" />
          )}
          {soundOn ? "Sound on" : "Sound off, tap to enable"}
        </Button>
        <Button variant="secondary" onClick={() => setPanelOpen(true)}>
          Menu availability
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <ColumnView
          title="NEW"
          column="new"
          orders={orders.filter((o) => o.status === "placed")}
          disabled={disabled}
          offsetMs={offsetMs}
        />
        <ColumnView
          title="PREPARING"
          column="preparing"
          orders={orders.filter(
            (o) => o.status === "accepted" || o.status === "preparing"
          )}
          disabled={disabled}
          offsetMs={offsetMs}
        />
        <ColumnView
          title="READY"
          column="ready"
          orders={orders.filter((o) => o.status === "ready")}
          disabled={disabled}
          offsetMs={offsetMs}
        />
      </div>

      <AvailabilityPanel
        items={menuItems}
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        disabled={disabled}
      />
    </div>
  );
}