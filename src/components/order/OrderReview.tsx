"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Minus, Plus, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useCart } from "@/components/cart/CartProvider";
import { formatPrice } from "@/lib/format";
import { placeOrder } from "@/app/(customer)/(ordering)/order/actions";
import { CallWaiterButton } from "@/components/customer/CallWaiterButton";

function newRequestId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function OrderReview() {
  const {
    ready,
    sessionId,
    tableNumber,
    cart,
    itemCount,
    subtotalPaise,
    setQuantity,
    setNote,
    clear,
  } = useCart();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<string[]>([]);
  
  const attempt = useRef<{ key: string; id: string } | null>(null);

  function submit() {
    setError(null);
    setUnavailable([]);

    const lines = cart.lines.map((l) => ({
      menuItemId: l.menuItemId,
      quantity: l.quantity,
      note: l.note,
    }));

    // Same cart contents keep the same request id, so a retry after a lost
    // response cannot create a duplicate order.
    const key = JSON.stringify([lines, cart.orderNote]);
    if (!attempt.current || attempt.current.key !== key) {
      attempt.current = { key, id: newRequestId() };
    }
    const clientRequestId = attempt.current.id;

    startTransition(async () => {
      try {
        const result = await placeOrder({
          clientRequestId,
          orderNote: cart.orderNote,
          lines,
        });

        if (result.ok) {
          clear();
          attempt.current = null;
          router.push("/orders");
          return;
        }

        setError(result.message);
        if (result.items) setUnavailable(result.items);
      } catch {
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  }

  if (!ready) return <p className="py-16 text-center text-muted">Loading...</p>;

  if (!sessionId) {
    return (
      <p className="py-16 text-center text-muted">
        No active session. Please scan the QR code on your table.
      </p>
    );
  }

  const header = (
    <header className="flex items-center justify-between">
      <Link
        href="/menu"
        className="flex min-h-[var(--tap-min)] items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Menu
      </Link>
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted">Table {tableNumber}</span>
        <CallWaiterButton />
      </div>
    </header>
  );

  if (cart.lines.length === 0) {
    return (
      <div>
        {header}
        <h1 className="mt-2 font-display text-3xl text-brand">Your order</h1>
        <p className="mt-10 text-center text-muted">Your order is empty.</p>
      </div>
    );
  }

  return (
    <div>
      {header}
      <h1 className="mt-2 font-display text-3xl text-brand">Your order</h1>

      <Card className="mt-6 divide-y divide-line">
        {cart.lines.map((line) => {
          const isUnavailable = unavailable.includes(line.name);
          return (
            <div
              key={line.id}
              className="flex items-start justify-between gap-3 p-4"
            >
              <div className="min-w-0">
                <p className="font-medium">{line.name}</p>
                {line.note && (
                  <p className="mt-1 text-sm text-muted">Note: {line.note}</p>
                )}
                <p className="mt-1 text-sm text-brand">
                  {formatPrice(line.pricePaise * line.quantity)}
                </p>
                {isUnavailable && (
                  <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-s-late">
                    <TriangleAlert aria-hidden className="size-4" />
                    No longer available
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center rounded-btn border border-line">
                <button
                  type="button"
                  aria-label={`Decrease quantity of ${line.name}`}
                  onClick={() => setQuantity(line.id, line.quantity - 1)}
                  className="flex size-11 items-center justify-center"
                >
                  <Minus aria-hidden className="size-4" />
                </button>
                <span className="w-7 text-center font-medium tabular-nums">
                  {line.quantity}
                </span>
                <button
                  type="button"
                  aria-label={`Increase quantity of ${line.name}`}
                  disabled={line.quantity >= 20}
                  onClick={() => setQuantity(line.id, line.quantity + 1)}
                  className="flex size-11 items-center justify-center disabled:opacity-40"
                >
                  <Plus aria-hidden className="size-4" />
                </button>
              </div>
            </div>
          );
        })}
      </Card>

      <label className="mt-6 block">
        <span className="text-sm font-medium">Note for the whole order</span>
        <textarea
          value={cart.orderNote}
          onChange={(e) => setNote(e.target.value)}
          maxLength={280}
          rows={2}
          className="mt-2 w-full rounded-btn border border-line bg-surface p-3 text-sm"
        />
      </label>

      <div className="mt-6 flex items-center justify-between text-lg">
        <span>Subtotal ({itemCount} items)</span>
        <span className="font-semibold">{formatPrice(subtotalPaise)}</span>
      </div>
      <p className="mt-1 text-xs text-muted">
        Tax is added on the final bill. You pay at the end of your meal.
      </p>

      {error && (
        <p
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-btn border border-s-late/50 bg-s-late/10 p-3 text-sm"
        >
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-s-late" />
          {error}
        </p>
      )}

      <Button size="lg" className="mt-6 w-full" disabled={pending} onClick={submit}>
        {pending ? "Placing order..." : "Place order"}
      </Button>
    </div>
  );
}