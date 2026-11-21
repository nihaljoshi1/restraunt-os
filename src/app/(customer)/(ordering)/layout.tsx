import { Suspense, type ReactNode } from "react";
import { getCurrentSession } from "@/lib/session";
import { CartProvider } from "@/components/cart/CartProvider";

async function WithSession({ children }: { children: ReactNode }) {
  const session = await getCurrentSession();

  return (
    <CartProvider
      session={
        session
          ? { sessionId: session.sessionId, tableNumber: session.tableNumber }
          : null
      }
    >
      {children}
    </CartProvider>
  );
}

export default function OrderingLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p className="px-6 py-16 text-muted">Loading...</p>}>
      <WithSession>{children}</WithSession>
    </Suspense>
  );
}