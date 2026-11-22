import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/Card";
import { CategoryRow } from "@/components/admin/CategoryRow";

export const metadata: Metadata = {
  title: "Categories",
  robots: { index: false },
};

type Row = { id: string; name: string; sort_order: number; is_active: boolean };

async function CategoriesContent() {
  await requireStaff(["owner"]);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, sort_order, is_active")
    .order("sort_order");

  const rows = (data ?? []) as Row[];

  return (
    <div>
      <Link href="/admin/menu" className="text-sm text-muted underline underline-offset-4">
        Back to menu
      </Link>
      <h1 className="mb-2 mt-1 text-3xl font-semibold">Categories</h1>
      <p className="mb-6 text-sm text-muted">
        Hiding a category hides every item in it from guests.
      </p>

      {error && (
        <p className="mb-6 rounded-btn border border-s-late/50 bg-s-late/10 p-3">
          Could not load categories: {error.message}
        </p>
      )}

      <Card className="divide-y divide-line">
        {rows.map((r) => (
          <CategoryRow
            key={`${r.id}-${r.name}-${r.sort_order}-${r.is_active}`}
            id={r.id}
            initialName={r.name}
            initialSort={r.sort_order}
            initialActive={r.is_active}
          />
        ))}
        <CategoryRow id={null} initialName="" initialSort={rows.length + 1} initialActive />
      </Card>
    </div>
  );
}

export default function CategoriesPage() {
  return (
    <main className="p-5">
      <Suspense fallback={<p className="text-muted">Loading...</p>}>
        <CategoriesContent />
      </Suspense>
    </main>
  );
}