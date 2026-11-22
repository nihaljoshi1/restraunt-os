import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Check } from "lucide-react";
import { getSessionForBill } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildUpiUrl, upiQrDataUrl } from "@/lib/upi";
import { formatPrice } from "@/lib/format";
import { Card } from "@/components/ui/Card";
import { AutoRefresh } from "@/components/orders/AutoRefresh";
import { PaymentPanel } from "@/components/bill/PaymentPanel";
import { createPayToken } from "@/lib/pay-token";
import { getBaseUrl } from "@/lib/base-url";

export const metadata: Metadata = {
  title: "Your bill",
  robots: { index: false },
};

type BillJson = {
  subtotal_paise: number;
  tax_paise: number;
  total_paise: number;
  gst_percent: number;
};

type OrderRow = {
  id: string;
  order_number: number;
  order_items: {
    id: string;
    name_snapshot: string;
    price_paise_snapshot: number;
    quantity: number;
    status: string;
  }[];
};

async function BillContent() {
  const session = await getSessionForBill();

  if (!session) {
    return (
      <p className="py-16 text-center text-muted">
        No active session. Please scan the QR code on your table.
      </p>
    );
  }

  const db = createAdminClient();

  if (session.status === "closed") {
    const { data } = await db
      .from("payments")
      .select("method, amount_paise, provider")
      .eq("session_id", session.sessionId)
      .eq("status", "confirmed")
      .maybeSingle();

    const paid = data as { method: string; amount_paise: number; provider: string } | null

    return (
      <div className="py-10 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-s-ready/15 text-s-ready">
          <Check aria-hidden className="size-7" />
        </div>
        <h1 className="mt-5 font-display text-3xl text-brand">
          Payment received
        </h1>
        {paid && (
          <p className="mt-2 text-lg">
            {formatPrice(paid.amount_paise)} by {paid.method.toUpperCase()}
            {paid.provider === "demo_gateway" ? " (demo)" : ""}
          </p>
        )}
        <p className="mt-4 text-muted">Thank you for dining with us.</p>
      </div>
    );
  }

  if (session.status === "open") redirect("/orders");

  const [billRes, ordersRes, settingsRes, pendingRes] = await Promise.all([
    db.rpc("compute_bill", { p_session_id: session.sessionId }),
    db
      .from("orders")
      .select(
        "id, order_number, order_items ( id, name_snapshot, price_paise_snapshot, quantity, status )"
      )
      .eq("session_id", session.sessionId)
      .neq("status", "cancelled")
      .order("placed_at", { ascending: true }),
    db
      .from("settings")
      .select("upi_vpa, upi_payee_name, payment_mode")
      .eq("id", 1)
      .single(),
    db
      .from("payments")
      .select("method")
      .eq("session_id", session.sessionId)
      .eq("status", "pending")
      .maybeSingle(),
  ]);

  if (billRes.error || ordersRes.error || settingsRes.error || !billRes.data) {
    return (
      <p className="mt-8 rounded-card bg-s-late/20 p-4 text-s-late">
        Could not load your bill. Please ask staff for help.
      </p>
    );
  }

  const settings = settingsRes.data;
  const bill = billRes.data as BillJson;
  const orders = (ordersRes.data ?? []) as OrderRow[];
  const demo = settings.payment_mode === "demo";
  const upiUrl = buildUpiUrl({
    vpa: settings.upi_vpa,
    payeeName: settings.upi_payee_name,
    amountPaise: bill.total_paise,
    note: `Table ${session.tableNumber} bill`,
  });
  const checkoutUrl = demo
    ? `${await getBaseUrl()}/pay/${createPayToken(session.sessionId)}`
    : null;
  const qrDataUrl = await upiQrDataUrl(checkoutUrl ?? upiUrl);
  const pendingMethod = (pendingRes.data as { method: "upi" | "cash" } | null)?.method ?? null;

  return (
    <div>
      <AutoRefresh intervalMs={4000} />

      <header className="flex items-center justify-between">
        <Link
          href="/orders"
          className="flex min-h-[var(--tap-min)] items-center gap-2 text-sm"
        >
          <ArrowLeft aria-hidden className="size-4" />
          Orders
        </Link>
        <span className="text-sm text-muted">Table {session.tableNumber}</span>
      </header>

      <h1 className="mt-2 font-display text-3xl text-brand">Your bill</h1>

      <Card className="mt-6 divide-y divide-line">
        {orders.map((order) => (
          <div key={order.id} className="p-4">
            <p className="text-sm text-muted">Order #{order.order_number}</p>
            <ul className="mt-2 space-y-1.5">
              {order.order_items
                .filter((i) => i.status !== "cancelled")
                .map((item) => (
                  <li key={item.id} className="flex justify-between gap-3 text-sm">
                    <span>
                      {item.quantity}x {item.name_snapshot}
                    </span>
                    <span className="tabular-nums">
                      {formatPrice(item.price_paise_snapshot * item.quantity)}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </Card>

      <dl className="mt-6 space-y-2">
        <div className="flex justify-between">
          <dt className="text-muted">Subtotal</dt>
          <dd className="tabular-nums">{formatPrice(bill.subtotal_paise)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">GST {bill.gst_percent}%</dt>
          <dd className="tabular-nums">{formatPrice(bill.tax_paise)}</dd>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-xl font-semibold">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatPrice(bill.total_paise)}</dd>
        </div>
      </dl>

      <PaymentPanel
        mode={demo ? "demo" : "manual"}
        upiUrl={upiUrl}
        checkoutUrl={checkoutUrl}
        qrDataUrl={qrDataUrl}
        pendingMethod={pendingMethod}
      />
    </div>
  );
}

export default function BillPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <Suspense fallback={<p className="py-16 text-center text-muted">Loading...</p>}>
        <BillContent />
      </Suspense>
    </main>
  );
}