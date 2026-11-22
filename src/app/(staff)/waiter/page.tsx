import { Suspense } from "react";
import type { Metadata } from "next";
import { requireStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { Button } from "@/components/ui/Button";
import { AutoRefresh } from "@/components/orders/AutoRefresh";
import {
  WaiterBoard,
  type BillRow,
  type CallRow,
  type ReadyRow,
} from "@/components/waiter/WaiterBoard";
import { signOut } from "@/app/(staff)/staff/login/actions";

export const metadata: Metadata = {
  title: "Waiter",
  robots: { index: false },
};

type TableRel = { table_number: number };
type SessionRel = { dining_tables: TableRel | TableRel[] | null };

type CallRowRaw = {
  id: string;
  status: "open" | "attending";
  created_at: string;
  attended_at: string | null;
  attended_by: string | null;
  dining_tables: TableRel | TableRel[] | null;
};

type ReadyRowRaw = {
  id: string;
  order_number: number;
  ready_at: string | null;
  order_items: { id: string }[];
  table_sessions: SessionRel | SessionRel[] | null;
};

type BillRowRaw = {
  id: string;
  dining_tables: TableRel | TableRel[] | null;
  payments: { method: "upi" | "cash"; status: "pending" | "confirmed" }[];
};

function oneOf<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

async function WaiterContent() {
  const staff = await requireStaff(["waiter", "owner"]);
  const supabase = await createClient();

  const [callsRes, readyRes, billsRes] = await Promise.all([
    supabase
      .from("waiter_calls")
      .select(
        "id, status, created_at, attended_at, attended_by, dining_tables ( table_number )"
      )
      .in("status", ["open", "attending"])
      .order("created_at", { ascending: true }),
    supabase
      .from("orders")
      .select(
        `id, order_number, ready_at, order_items ( id ),
         table_sessions ( dining_tables ( table_number ) )`
      )
      .eq("status", "ready")
      .order("ready_at", { ascending: true }),
    supabase
      .from("table_sessions")
      .select("id, dining_tables ( table_number ), payments ( method, status )")
      .eq("status", "paying")
      .order("opened_at", { ascending: true }),
  ]);

  const calls: CallRow[] = ((callsRes.data ?? []) as CallRowRaw[]).map((c) => ({
    id: c.id,
    status: c.status,
    tableNumber: oneOf(c.dining_tables)?.table_number ?? null,
    createdAt: c.created_at,
    attendedAt: c.attended_at,
    attendedBy: c.attended_by,
  }));

  const ready: ReadyRow[] = ((readyRes.data ?? []) as ReadyRowRaw[]).map((o) => ({
    id: o.id,
    orderNumber: o.order_number,
    tableNumber:
      oneOf(oneOf(o.table_sessions)?.dining_tables ?? null)?.table_number ?? null,
    readyAt: o.ready_at,
    itemCount: o.order_items.length,
  }));

  // Totals come from the database function, which only the service role may call.
  // The staff check above has already passed.
  const admin = createAdminClient();
  const billRaw = (billsRes.data ?? []) as BillRowRaw[];
  const totals = await Promise.all(
    billRaw.map((b) => admin.rpc("compute_bill", { p_session_id: b.id }))
  );

  const bills: BillRow[] = billRaw.map((b, i) => ({
    sessionId: b.id,
    tableNumber: oneOf(b.dining_tables)?.table_number ?? null,
    totalPaise: (totals[i].data as { total_paise: number } | null)?.total_paise ?? 0,
    pendingMethod: b.payments.find((p) => p.status === "pending")?.method ?? null,
  }));

  const loadError = callsRes.error ?? readyRes.error ?? billsRes.error;

  return (
    <div>
      <AutoRefresh intervalMs={15000} />

      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Waiter</h1>
        <div className="flex items-center gap-4 text-sm text-muted">
          <span>
            {staff.fullName} ({staff.role})
          </span>
          <form action={signOut}>
            <Button type="submit" variant="secondary">
              Sign out
            </Button>
          </form>
        </div>
      </header>

      {loadError && (
        <p className="mb-6 rounded-btn border border-s-late/50 bg-s-late/10 p-3">
          Could not load data: {loadError.message}
        </p>
      )}

      <WaiterBoard calls={calls} ready={ready} bills={bills} staffId={staff.id} />
    </div>
  );
}

export default function WaiterPage() {
  return (
    <main className="p-5">
      <Suspense fallback={<p className="text-muted">Loading...</p>}>
        <WaiterContent />
      </Suspense>
    </main>
  );
}