import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createQrToken } from "@/lib/qr-token";

async function TableLinks() {
  const db = createAdminClient();
  const { data: tables, error } = await db
    .from("dining_tables")
    .select("table_number, qr_version")
    .order("table_number");

  if (error) return <p className="text-s-late">Error: {error.message}</p>;

  return (
    <ul className="mt-6 space-y-2">
      {tables?.map((t) => {
        const token = createQrToken(t.table_number, t.qr_version);
        return (
          <li key={t.table_number}>
            <Link
              prefetch={false}
              href={`/t/${token}`}
              className="text-brand underline"
            >
              Table {t.table_number} (v{t.qr_version})
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function DevQrPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto max-w-md px-6 py-12">
      <h1 className="font-display text-3xl text-brand">Dev QR links</h1>
      <p className="mt-2 text-sm text-muted">Development only.</p>
      <Suspense fallback={<p className="mt-6 text-muted">Loading...</p>}>
        <TableLinks />
      </Suspense>
    </main>
  );
}