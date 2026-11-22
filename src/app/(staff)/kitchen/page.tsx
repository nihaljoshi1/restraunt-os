import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { requireStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/Button";
import { AutoRefresh } from "@/components/orders/AutoRefresh";
import { KitchenBoard, type KitchenOrder } from "@/components/kitchen/KitchenBoard";
import type { AvailabilityItem } from "@/components/kitchen/AvailabilityPanel";
import { signOut } from "@/app/(staff)/staff/login/actions";

export const metadata: Metadata = {
  title: "Kitchen",
  robots: { index: false },
};

type TableRel = { table_number: number };
type SessionRel = { dining_tables: TableRel | TableRel[] | null };

type Row = {
  id: string;
  order_number: number;
  status: KitchenOrder["status"];
  notes: string | null;
  placed_at: string;
  accepted_at: string | null;
  ready_at: string | null;
  order_items: {
    id: string;
    name_snapshot: string;
    quantity: number;
    notes: string | null;
  }[];
  table_sessions: SessionRel | SessionRel[] | null;
};

type CategoryRel = { name: string; sort_order: number };
type ItemRow = {
  id: string;
  name: string;
  is_available: boolean;
  categories: CategoryRel | CategoryRel[] | null;
};

function tableNumberOf(row: Row): number | null {
  const s = Array.isArray(row.table_sessions)
    ? row.table_sessions[0]
    : row.table_sessions;
  if (!s) return null;
  const t = Array.isArray(s.dining_tables) ? s.dining_tables[0] : s.dining_tables;
  return t ? t.table_number : null;
}

function categoryOf(row: ItemRow): CategoryRel {
  const c = Array.isArray(row.categories) ? row.categories[0] : row.categories;
  return c ?? { name: "Other", sort_order: 999 };
}

async function KitchenContent() {
  const staff = await requireStaff(["kitchen", "owner"]);
  const supabase = await createClient();

  const [ordersRes, itemsRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        `id, order_number, status, notes, placed_at, accepted_at, ready_at,
         order_items ( id, name_snapshot, quantity, notes ),
         table_sessions ( dining_tables ( table_number ) )`
      )
      .in("status", ["placed", "accepted", "preparing", "ready"])
      .order("placed_at", { ascending: true }),
    supabase
      .from("menu_items")
      .select("id, name, is_available, categories ( name, sort_order )")
      .order("name"),
  ]);

  const orders: KitchenOrder[] = ((ordersRes.data ?? []) as Row[]).map((r) => ({
    id: r.id,
    orderNumber: r.order_number,
    status: r.status,
    tableNumber: tableNumberOf(r),
    notes: r.notes,
    placedAt: r.placed_at,
    acceptedAt: r.accepted_at,
    readyAt: r.ready_at,
    items: r.order_items.map((i) => ({
      id: i.id,
      name: i.name_snapshot,
      quantity: i.quantity,
      notes: i.notes,
    })),
  }));

  const menuItems: AvailabilityItem[] = ((itemsRes.data ?? []) as ItemRow[])
    .map((r) => ({ row: r, category: categoryOf(r) }))
    .sort(
      (a, b) =>
        a.category.sort_order - b.category.sort_order ||
        a.row.name.localeCompare(b.row.name)
    )
    .map(({ row, category }) => ({
      id: row.id,
      name: row.name,
      category: category.name,
      isAvailable: row.is_available,
    }));

  const loadError = ordersRes.error ?? itemsRes.error;

  return (
    <div>
      <AutoRefresh intervalMs={15000} />

      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Kitchen</h1>
        <div className="flex items-center gap-4 text-sm text-muted">
          {staff.role === "owner" && (
            <Link href="/admin/tables" className="underline underline-offset-4">
              Tables and QR
            </Link>
          )}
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

      <KitchenBoard orders={orders} menuItems={menuItems} />
    </div>
  );
}

export default function KitchenPage() {
  return (
    <main className="p-5">
      <Suspense fallback={<p className="text-muted">Loading...</p>}>
        <KitchenContent />
      </Suspense>
    </main>
  );
}