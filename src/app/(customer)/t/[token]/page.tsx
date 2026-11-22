import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { brand } from "@/lib/brand";
import { Button } from "@/components/ui/Button";
import { verifyQrToken } from "@/lib/qr-token";
import { findActiveTable } from "@/lib/session";
import { startSession } from "./actions";

export const metadata: Metadata = {
  title: "Welcome",
  robots: { index: false },
};

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
};

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="font-display text-4xl text-brand">{brand.name}</h1>
      <p className="mt-2 text-muted">{brand.tagline}</p>
      <div className="mt-12 flex w-full flex-col items-center">{children}</div>
      <p className="mt-16 text-xs text-muted">{brand.demoNotice}</p>
    </main>
  );
}

async function Landing({ params, searchParams }: Props) {
  const { token } = await params;
  const { error } = await searchParams;
  const parsed = verifyQrToken(token);
  const table = parsed
    ? await findActiveTable(parsed.tableNumber, parsed.version)
    : null;

  if (!table) {
    return (
      <Shell>
        <p className="text-xl">This QR code is no longer valid.</p>
        <p className="mt-2 text-muted">Please ask staff for help.</p>
      </Shell>
    );
  }

  return (
    <Shell>
      <p className="text-muted">You are at</p>
      <p className="mt-1 font-display text-6xl text-brand">
        Table {table.table_number}
      </p>

      {error === "busy" && (
        <p
          role="alert"
          className="mt-6 rounded-btn border border-s-late/50 bg-s-late/10 p-3 text-sm"
        >
          Too many people are trying to connect right now. Please wait a minute
          and try again, or ask a waiter.
        </p>
      )}

      <form action={startSession.bind(null, token)} className="mt-10 w-full">
        <Button type="submit" size="lg" className="w-full">
          View menu and order
        </Button>
      </form>
    </Shell>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense
      fallback={
        <Shell>
          <p className="text-muted">Loading...</p>
        </Shell>
      }
    >
      <Landing {...props} />
    </Suspense>
  );
}