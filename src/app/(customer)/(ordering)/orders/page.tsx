import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { getCurrentSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Card } from "@/components/ui/Card";
import { AutoRefresh } from "@/components/orders/AutoRefresh";
import { OrderStepper, type StepperStatus } from "@/components/orders/OrderStepper";
import { CancelOrderButton } from "@/components/orders/CancelOrderButton";
import { CallWaiterButton } from "@/components/customer/CallWaiterButton";
import { RequestBillButton } from "@/components/orders/RequestBillButton";

export const metadata: Metadata = {
  title: "Your orders",
  robots: { index: false },
};

type OrderStatus = StepperStatus | "cancelled";
type Prep = { prep_minutes: number };

type OrderItemRow = {
  id: string;
  name_snapshot: string;
  price_paise_snapshot: number;
  quantity: number;
  notes: string | null;
  menu_items: Prep | Prep[] | null;
};

type OrderRow = {
  id: string;
  order_number: number;
  status: OrderStatus;
  notes: string | null;
  placed_at: string;
  order_items: OrderItemRow[];
};

const STATUS_TEXT: Record<OrderStatus, string> = {
  placed: "Waiting for the kitchen",
  accepted: "Accepted by the kitchen",
  preparing: "Being prepared",
  ready: "Ready, on its way to you",
  served: "Served",
  cancelled: "Cancelled",
};

function prepMinutes(item: OrderItemRow): number {
  const m = Array.isArray(item.menu_items) ? item.menu_items[0] : item.menu_items;
  return m ? m.prep_minutes : 0;
}

function orderTotal(order: OrderRow): number {
  return order.order_items.reduce(
    (sum, i) => sum + i.price_paise_snapshot * i.quantity,
    0
  );
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

async function OrdersContent() {
  const session = await getCurrentSession();

  if (!session) {
    return (
      <p className="py-16 text-center text-muted">
        No active session. Please scan the QR code on your table.
      </p>
    );
  }

  const db = createAdminClient();
  const { data, error } = await db
    .from("orders")
    .select(
      `id, order_number, status, notes, placed_at,
       order_items ( id, name_snapshot, price_paise_snapshot, quantity, notes,
         menu_items ( prep_minutes ) )`
    )
    .eq("session_id", session.sessionId)
    .order("placed_at", { ascending: false });

  if (error) {
    return (
      <p className="mt-8 rounded-card bg-s-late/20 p-4 text-s-late">
        Could not load your orders. Please ask staff for help.
      </p>
    );
  }

  const orders = (data ?? []) as OrderRow[];
  const inProgress = orders.some((o) =>
    ["placed", "accepted", "preparing"].includes(o.status)
  );
  const hasBillable = orders.some((o) => o.status !== "cancelled");
  const tableTotal = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + orderTotal(o), 0);

  return (
    <div>
      <AutoRefresh />

      <header className="flex items-center justify-between">
        <Link
          href="/menu"
          className="flex min-h-[var(--tap-min)] items-center gap-2 text-sm"
        >
          <ArrowLeft aria-hidden className="size-4" />
          Menu
        </Link>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted">Table {session.tableNumber}</span>
          <CallWaiterButton />
        </div>
      </header>

      <h1 className="mt-2 font-display text-3xl text-brand">Your orders</h1>

      {orders.length === 0 ? (
        <p className="mt-10 text-center text-muted">No orders yet.</p>
      ) : (
        <div className="mt-6 space-y-4">
          {orders.map((order) => {
            const cancelled = order.status === "cancelled";
            const waiting = ["placed", "accepted", "preparing"].includes(order.status);
            const estimate = Math.max(0, ...order.order_items.map(prepMinutes));

            return (
              <Card key={order.id} className={cn("p-5", cancelled && "opacity-70")}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-muted">Order</p>
                    <p className="text-3xl font-semibold tabular-nums">
                      #{order.order_number}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{STATUS_TEXT[order.status]}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      Placed {formatTime(order.placed_at)}
                    </p>
                  </div>
                </div>

                {!cancelled && (
                  <div className="mt-5">
                    <OrderStepper status={order.status as StepperStatus} />
                  </div>
                )}

                {waiting && estimate > 0 && (
                  <p className="mt-4 text-sm text-muted">
                    Usually ready in about {estimate} min.
                  </p>
                )}

                <ul className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
                  {order.order_items.map((item) => (
                    <li key={item.id}>
                      <span className={cancelled ? "line-through" : undefined}>
                        {item.quantity}x {item.name_snapshot}
                      </span>
                      {item.notes && (
                        <span className="block text-xs text-muted">
                          Note: {item.notes}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>

                {order.notes && (
                  <p className="mt-3 text-xs text-muted">Order note: {order.notes}</p>
                )}

                <p className="mt-4 text-right text-sm">
                  Order total{" "}
                  <span className="font-semibold">{formatPrice(orderTotal(order))}</span>
                </p>

                {order.status === "placed" && (
                  <CancelOrderButton orderId={order.id} />
                )}
              </Card>
            );
          })}
        </div>
      )}

      {orders.length > 0 && (
        <p className="mt-6 text-center text-sm text-muted">
          Table total so far {formatPrice(tableTotal)}. Tax is added on the final
          bill.
        </p>
      )}
      {session.status === "paying" ? (
        <Link
          href="/bill"
          className="mt-6 flex min-h-[var(--tap-min)] items-center justify-center rounded-btn bg-brand font-medium text-brand-fg"
        >
          View bill
        </Link>
      ) : hasBillable ? (
        <RequestBillButton disabled={inProgress} />
      ) : null}
      <Link
        href="/menu"
        className="mt-6 flex min-h-[var(--tap-min)] items-center justify-center rounded-btn border border-line bg-raised"
      >
        Order more
      </Link>
    </div>
  );
}

export default function OrdersPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <Suspense fallback={<p className="py-16 text-center text-muted">Loading...</p>}>
        <OrdersContent />
      </Suspense>
    </main>
  );
}