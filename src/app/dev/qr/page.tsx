import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createQrToken } from "@/lib/qr-token";
import { getBaseUrl } from "@/lib/base-url";
import { upiQrDataUrl } from "@/lib/upi";

type TableRow = { table_number: number; qr_version: number };

async function TableQrs() {
  const db = createAdminClient();
  const { data, error } = await db
    .from("dining_tables")
    .select("table_number, qr_version")
    .eq("is_active", true)
    .order("table_number");

  if (error) return <p className="text-s-late">Error: {error.message}</p>;

  const base = await getBaseUrl();
  const unsuitable = /localhost|127\.0\.0\.1/.test(base);

  const items = await Promise.all(
    ((data ?? []) as TableRow[]).map(async (t) => {
      const path = `/t/${createQrToken(t.table_number, t.qr_version)}`;
      return {
        tableNumber: t.table_number,
        version: t.qr_version,
        path,
        qr: await upiQrDataUrl(`${base}${path}`),
      };
    })
  );

  return (
    <div>
      <p className="mt-2 text-sm text-muted">
        QR codes point to <span className="font-mono">{base}</span>
      </p>
      {unsuitable && (
        <p
          role="alert"
          className="mt-3 rounded-btn border border-s-late/50 bg-s-late/10 p-3 text-sm"
        >
          This address is localhost, which a phone cannot open. Open this page
          using your network address instead, for example
          http://192.168.1.2:3000/dev/qr
        </p>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {items.map((item) => (
          <div key={item.tableNumber} className="text-center">
            <div className="rounded-card bg-white p-2">
              <Image
                src={item.qr}
                alt={`QR code for table ${item.tableNumber}`}
                width={200}
                height={200}
                unoptimized
                className="h-auto w-full"
              />
            </div>
            <p className="mt-2 font-medium">Table {item.tableNumber}</p>
            <Link
              prefetch={false}
              href={item.path}
              className="text-sm text-brand underline"
            >
              Open on this device (v{item.version})
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DevQrPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="font-display text-3xl text-brand">Dev QR codes</h1>
      <p className="mt-2 text-sm text-muted">Development only.</p>
      <Suspense fallback={<p className="mt-6 text-muted">Loading...</p>}>
        <TableQrs />
      </Suspense>
    </main>
  );
}