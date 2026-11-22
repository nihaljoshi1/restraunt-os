import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";
import { getBaseUrl } from "@/lib/base-url";
import { createQrToken } from "@/lib/qr-token";
import { Card } from "@/components/ui/Card";
import { RotateButton } from "@/components/admin/RotateButton";

export const metadata: Metadata = {
  title: "Tables and QR",
  robots: { index: false },
};

type TableRow = {
  id: string;
  table_number: number;
  qr_version: number;
  is_active: boolean;
};

async function TablesContent() {
  await requireStaff(["owner"]);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("dining_tables")
    .select("id, table_number, qr_version, is_active")
    .order("table_number");

  const base = await getBaseUrl();
  const unsuitable = /localhost|127\.0\.0\.1|^https?:\/\/\d/.test(base);
  const tables = (data ?? []) as TableRow[];

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/kitchen" className="text-sm text-muted underline underline-offset-4">
            Back to kitchen
          </Link>
          <h1 className="mt-1 text-3xl font-semibold">Tables and QR</h1>
        </div>
        <a
          href="/admin/qr-sheet"
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-[var(--tap-min)] items-center rounded-btn bg-brand px-6 font-semibold text-brand-fg"
        >
          Download QR sheet (PDF)
        </a>
      </header>

      <p className="text-sm text-muted">
        QR codes will point to <span className="font-mono">{base}</span>
      </p>
      {unsuitable && (
        <p
          role="alert"
          className="mt-3 rounded-btn border border-s-preparing/60 bg-s-preparing/10 p-3 text-sm"
        >
          This address only works on your own network. Open this page from your
          deployed website before printing QR codes for real tables.
        </p>
      )}

      {error && (
        <p className="mt-6 rounded-btn border border-s-late/50 bg-s-late/10 p-3">
          Could not load tables: {error.message}
        </p>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {tables.map((t) => (
          <Card key={t.id} className="flex items-start justify-between gap-4 p-5">
            <div>
              <p className="text-2xl font-semibold">Table {t.table_number}</p>
              <p className="mt-1 text-sm text-muted">
                QR version {t.qr_version}
                {t.is_active ? "" : " (inactive)"}
              </p>
              {t.is_active && (
                <Link
                  prefetch={false}
                  href={`/t/${createQrToken(t.table_number, t.qr_version)}`}
                  className="mt-3 inline-block text-sm underline underline-offset-4"
                >
                  Open as customer
                </Link>
              )}
            </div>
            <RotateButton tableId={t.id} tableNumber={t.table_number} />
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function TablesPage() {
  return (
    <main className="p-5">
      <Suspense fallback={<p className="text-muted">Loading...</p>}>
        <TablesContent />
      </Suspense>
    </main>
  );
}