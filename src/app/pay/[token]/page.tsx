import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { verifyPayToken } from "@/lib/pay-token";
import { createAdminClient } from "@/lib/supabase/admin";
import { DemoCheckout } from "@/components/pay/DemoCheckout";

export const metadata: Metadata = {
  title: "Demo checkout",
  robots: { index: false },
};

type BillJson = {
  subtotal_paise: number;
  tax_paise: number;
  total_paise: number;
  gst_percent: number;
};

function Shell({ children }: { children: ReactNode }) {
  return (
    <div
      data-surface="checkout"
      className="flex min-h-dvh items-center justify-center bg-canvas p-4 text-ink"
    >
      {children}
    </div>
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <Shell>
      <div className="w-full max-w-md rounded-card border border-line bg-surface p-8 text-center">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-2 text-muted">{body}</p>
      </div>
    </Shell>
  );
}

async function CheckoutContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const parsed = verifyPayToken(token);

  if (!parsed) {
    return (
      <Notice
        title="This payment link is not valid"
        body="It may have expired. Please scan the QR code on your bill again."
      />
    );
  }

  const db = createAdminClient();
  const [sessionRes, settingsRes] = await Promise.all([
    db
      .from("table_sessions")
      .select("id, status, dining_tables ( table_number )")
      .eq("id", parsed.sessionId)
      .maybeSingle(),
    db
      .from("settings")
      .select("payment_mode, upi_payee_name")
      .eq("id", 1)
      .single(),
  ]);

  if (sessionRes.error || !sessionRes.data || settingsRes.error) {
    return (
      <Notice
        title="Something went wrong"
        body="We could not load this payment. Please ask staff for help."
      />
    );
  }

  const settings = settingsRes.data as { payment_mode: string; upi_payee_name: string };
  if (settings.payment_mode !== "demo") {
    return (
      <Notice
        title="Demo checkout is turned off"
        body="Please pay at your table with a waiter."
      />
    );
  }

  const session = sessionRes.data as {
    id: string;
    status: "open" | "paying" | "closed";
    dining_tables: { table_number: number } | { table_number: number }[] | null;
  };
  const table = Array.isArray(session.dining_tables)
    ? session.dining_tables[0]
    : session.dining_tables;
  const tableNumber = table?.table_number ?? 0;

  if (session.status === "closed") {
    const { data } = await db
      .from("payments")
      .select("amount_paise, provider_ref")
      .eq("session_id", session.id)
      .eq("status", "confirmed")
      .maybeSingle();

    const paid = data as { amount_paise: number; provider_ref: string | null } | null;

    return (
      <Shell>
        <DemoCheckout
          token={token}
          merchant={settings.upi_payee_name}
          tableNumber={tableNumber}
          subtotalPaise={0}
          taxPaise={0}
          gstPercent={0}
          totalPaise={paid?.amount_paise ?? 0}
          initialPaid={{
            reference: paid?.provider_ref ?? "paid",
            amountPaise: paid?.amount_paise ?? 0,
          }}
        />
      </Shell>
    );
  }

  if (session.status !== "paying") {
    return (
      <Notice
        title="No bill to pay yet"
        body="The bill has not been requested for this table."
      />
    );
  }

  const billRes = await db.rpc("compute_bill", { p_session_id: session.id });
  if (billRes.error || !billRes.data) {
    return (
      <Notice
        title="Something went wrong"
        body="We could not load this bill. Please ask staff for help."
      />
    );
  }
  const bill = billRes.data as BillJson;

  return (
    <Shell>
      <DemoCheckout
        token={token}
        merchant={settings.upi_payee_name}
        tableNumber={tableNumber}
        subtotalPaise={bill.subtotal_paise}
        taxPaise={bill.tax_paise}
        gstPercent={bill.gst_percent}
        totalPaise={bill.total_paise}
        initialPaid={null}
      />
    </Shell>
  );
}

export default function PayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <Shell>
          <p className="text-muted">Loading checkout...</p>
        </Shell>
      }
    >
      <CheckoutContent params={params} />
    </Suspense>
  );
}