"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Volume2, VolumeX, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Timer } from "@/components/ui/Timer";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";
import { ConnectionPill } from "@/components/staff/ConnectionPill";
import { useStaffRealtime } from "@/components/staff/useStaffRealtime";
import { useServerOffset } from "@/components/staff/useServerOffset";
import { useChime } from "@/components/staff/useChime";
import { transitionOrder } from "@/app/(staff)/kitchen/actions";
import {
  confirmPayment,
  rejectPayment,
  waiterCallAction,
  type CallAction,
} from "@/app/(staff)/waiter/actions";

export type CallRow = {
  id: string;
  status: "open" | "attending";
  tableNumber: number | null;
  createdAt: string;
  attendedAt: string | null;
  attendedBy: string | null;
};

export type ReadyRow = {
  id: string;
  orderNumber: number;
  tableNumber: number | null;
  readyAt: string | null;
  itemCount: number;
};

export type BillRow = {
  sessionId: string;
  tableNumber: number | null;
  totalPaise: number;
  pendingMethod: "upi" | "cash" | null;
};

function CallCard({
  call,
  staffId,
  disabled,
  offsetMs,
}: {
  call: CallRow;
  staffId: string;
  disabled: boolean;
  offsetMs: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const mine = call.attendedBy === staffId;
  const blocked = pending || disabled;

  function run(action: CallAction) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await waiterCallAction(call.id, action);
        if (!result.ok) setError(result.message);
        router.refresh();
      } catch {
        setError("Connection problem. Try again.");
      }
    });
  }

  const [warn, late] = call.status === "open" ? [2, 5] : [5, 10];
  const since =
    call.status === "open" ? call.createdAt : (call.attendedAt ?? call.createdAt);

  return (
    <Card className={cn("p-5", call.status === "open" && "ring-2 ring-s-new")}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-4xl font-semibold">Table {call.tableNumber ?? "?"}</p>
          <p className="mt-1 text-muted">
            {call.status === "open"
              ? "Needs a waiter"
              : mine
                ? "You are attending"
                : "A colleague is attending"}
          </p>
        </div>
        <Timer
          since={since}
          warnAfterMin={warn}
          lateAfterMin={late}
          size="lg"
          offsetMs={offsetMs}
        />
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-s-late">
          {error}
        </p>
      )}

      <div className="mt-5">
        {call.status === "open" ? (
          <Button
            size="lg"
            className="w-full"
            disabled={blocked}
            onClick={() => run("attend")}
          >
            Attend
          </Button>
        ) : (
          <Button
            size="lg"
            className="w-full"
            disabled={blocked}
            onClick={() => run("resolve")}
          >
            Resolve
          </Button>
        )}
      </div>
    </Card>
  );
}

function ReadyCard({
  order,
  disabled,
  offsetMs,
}: {
  order: ReadyRow;
  disabled: boolean;
  offsetMs: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function serve() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await transitionOrder(order.id, "served");
        if (!result.ok) setError(result.message);
        router.refresh();
      } catch {
        setError("Connection problem. Try again.");
      }
    });
  }

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-4xl font-semibold tabular-nums">#{order.orderNumber}</p>
          <p className="mt-1 text-xl">
            Table {order.tableNumber ?? "?"}{" "}
            <span className="text-muted">
              - {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
            </span>
          </p>
        </div>
        {order.readyAt && (
          <Timer
            since={order.readyAt}
            warnAfterMin={3}
            lateAfterMin={6}
            size="lg"
            offsetMs={offsetMs}
          />
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-s-late">
          {error}
        </p>
      )}

      <Button
        size="lg"
        className="mt-5 w-full"
        disabled={pending || disabled}
        onClick={serve}
      >
        Mark served
      </Button>
    </Card>
  );
}

function BillCard({ bill, disabled }: { bill: BillRow; disabled: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<"upi" | "cash" | "pending" | null>(
    null
  );
  const blocked = pending || disabled;

  function confirm(method: "upi" | "cash" | null) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await confirmPayment(bill.sessionId, method);
        if (!result.ok) setError(result.message);
        setConfirming(null);
        router.refresh();
      } catch {
        setError("Connection problem. Try again.");
      }
    });
  }

  function reject() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await rejectPayment(bill.sessionId);
        if (!result.ok) setError(result.message);
        router.refresh();
      } catch {
        setError("Connection problem. Try again.");
      }
    });
  }

  const hint =
    bill.pendingMethod === "upi"
      ? "Customer says they paid by UPI. Check your UPI app for the credit before confirming."
      : bill.pendingMethod === "cash"
        ? "Customer will pay cash. Collect it, then confirm."
        : "Bill requested. Waiting for the customer to choose how to pay.";

  return (
    <Card className="p-5">
      <p className="text-4xl font-semibold">Table {bill.tableNumber ?? "?"}</p>
      <p className="mt-1 text-2xl tabular-nums">{formatPrice(bill.totalPaise)}</p>
      <p className="mt-3 text-sm text-muted">{hint}</p>

      {error && (
        <p role="alert" className="mt-4 text-sm text-s-late">
          {error}
        </p>
      )}

      <div className="mt-5 space-y-3">
        {confirming ? (
          <div className="rounded-btn border border-line bg-raised p-3">
            <p className="text-sm">
              Confirm {formatPrice(bill.totalPaise)} received? This closes the
              table.
            </p>
            <div className="mt-3 flex gap-3">
              <Button
                className="flex-1"
                disabled={blocked}
                onClick={() =>
                  confirm(confirming === "pending" ? null : confirming)
                }
              >
                {pending ? "Confirming..." : "Yes, confirm"}
              </Button>
              <Button
                variant="secondary"
                disabled={blocked}
                onClick={() => setConfirming(null)}
              >
                Back
              </Button>
            </div>
          </div>
        ) : bill.pendingMethod ? (
          <div className="flex gap-3">
            <Button
              size="lg"
              className="flex-1"
              disabled={blocked}
              onClick={() => setConfirming("pending")}
            >
              Confirm payment
            </Button>
            <Button
              variant="secondary"
              size="lg"
              disabled={blocked}
              onClick={reject}
            >
              Not received
            </Button>
          </div>
        ) : (
          <div className="flex gap-3">
            <Button
              size="lg"
              className="flex-1"
              disabled={blocked}
              onClick={() => setConfirming("cash")}
            >
              Cash received
            </Button>
            <Button
              variant="secondary"
              size="lg"
              className="flex-1"
              disabled={blocked}
              onClick={() => setConfirming("upi")}
            >
              UPI received
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title}>
      <h2 className="mb-4 text-lg font-semibold tracking-wide">
        {title} <span className="text-muted">({count})</span>
      </h2>
      <div className="space-y-4">
        {count === 0 && <p className="text-muted">Nothing here</p>}
        {children}
      </div>
    </section>
  );
}

export function WaiterBoard({
  calls,
  ready,
  bills,
  staffId,
}: {
  calls: CallRow[];
  ready: ReadyRow[];
  bills: BillRow[];
  staffId: string;
}) {
  const { state, online } = useStaffRealtime("waiter-board", [
    "waiter_calls",
    "orders",
    "table_sessions",
    "payments",
  ]);
  const offsetMs = useServerOffset();
  const { soundOn, toggle, chime } = useChime();
  const seen = useRef<Set<string> | null>(null);
  const disabled = !online;

  const open = calls.filter((c) => c.status === "open");
  const attending = calls.filter((c) => c.status === "attending");

  // Chime for a new call, a newly ready order or a new bill (never on first load).
  useEffect(() => {
    const keys = [
      ...calls.filter((c) => c.status === "open").map((c) => `call:${c.id}`),
      ...ready.map((r) => `ready:${r.id}`),
      ...bills.map((b) => `bill:${b.sessionId}`),
    ];
    const previous = seen.current;
    seen.current = new Set(keys);
    if (!previous) return;
    if (keys.some((k) => !previous.has(k))) chime();
  }, [calls, ready, bills, chime]);

  return (
    <div>
      {!online && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-card border-2 border-s-late bg-s-late/10 p-4 text-lg"
        >
          <WifiOff aria-hidden className="mt-1 size-6 shrink-0 text-s-late" />
          <p>
            <strong>Offline.</strong> This list may be out of date. Buttons are
            disabled until the connection returns.
          </p>
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <ConnectionPill state={state} />
        <Button variant="secondary" onClick={toggle} aria-pressed={soundOn}>
          {soundOn ? (
            <Volume2 aria-hidden className="size-5" />
          ) : (
            <VolumeX aria-hidden className="size-5" />
          )}
          {soundOn ? "Sound on" : "Sound off, tap to enable"}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-4">
        <Section title="CALLS" count={open.length}>
          {open.map((c) => (
            <CallCard
              key={c.id}
              call={c}
              staffId={staffId}
              disabled={disabled}
              offsetMs={offsetMs}
            />
          ))}
        </Section>
        <Section title="ATTENDING" count={attending.length}>
          {attending.map((c) => (
            <CallCard
              key={c.id}
              call={c}
              staffId={staffId}
              disabled={disabled}
              offsetMs={offsetMs}
            />
          ))}
        </Section>
        <Section title="READY TO SERVE" count={ready.length}>
          {ready.map((o) => (
            <ReadyCard
              key={o.id}
              order={o}
              disabled={disabled}
              offsetMs={offsetMs}
            />
          ))}
        </Section>
        <Section title="BILLS" count={bills.length}>
          {bills.map((b) => (
            <BillCard key={b.sessionId} bill={b} disabled={disabled} />
          ))}
        </Section>
      </div>
    </div>
  );
}