"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { rotateTableQr } from "@/app/(staff)/admin/tables/actions";

export function RotateButton({
  tableId,
  tableNumber,
}: {
  tableId: string;
  tableNumber: number;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function rotate() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await rotateTableQr(tableId);
        if (!result.ok) setError(result.message);
        setConfirming(false);
        router.refresh();
      } catch {
        setError("Connection problem. Try again.");
        setConfirming(false);
      }
    });
  }

  if (!confirming) {
    return (
      <div>
        <Button variant="secondary" onClick={() => setConfirming(true)}>
          Rotate QR
        </Button>
        {error && <p className="mt-2 text-sm text-s-late">{error}</p>}
      </div>
    );
  }

  return (
    <div className="max-w-xs">
      <p className="text-sm">
        Printed QR codes for table {tableNumber} will stop working. Guests
        already seated keep their session.
      </p>
      <div className="mt-2 flex gap-2">
        <Button variant="danger" disabled={pending} onClick={rotate}>
          {pending ? "Rotating..." : "Yes, rotate"}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}