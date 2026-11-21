"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { cancelOrder } from "@/app/(customer)/(ordering)/orders/actions";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function confirmCancel() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await cancelOrder(orderId);
        if (!result.ok) {
          setError(result.message);
          setConfirming(false);
        }
        router.refresh();
      } catch {
        setError("Could not reach the server. Please try again.");
        setConfirming(false);
      }
    });
  }

  return (
    <div className="mt-4">
      {error && (
        <p role="alert" className="mb-3 text-sm text-s-late">
          {error}
        </p>
      )}

      {!confirming ? (
        <Button variant="secondary" onClick={() => setConfirming(true)}>
          Cancel order
        </Button>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm">Cancel this order?</span>
          <Button variant="danger" disabled={pending} onClick={confirmCancel}>
            {pending ? "Cancelling..." : "Yes, cancel"}
          </Button>
          <Button variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
            Keep order
          </Button>
        </div>
      )}
    </div>
  );
}