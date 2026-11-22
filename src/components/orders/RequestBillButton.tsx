"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { requestBill } from "@/app/(customer)/(ordering)/bill/actions";

export function RequestBillButton({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await requestBill();
        if (result.ok) {
          router.push("/bill");
        } else {
          setError(result.message);
        }
      } catch {
        setError("Could not reach the server. Please try again.");
      }
    });
  }

  return (
    <div className="mt-6">
      <Button
        size="lg"
        className="w-full"
        disabled={disabled || pending}
        onClick={submit}
      >
        {pending ? "Requesting..." : "Request bill"}
      </Button>
      {disabled && (
        <p className="mt-2 text-center text-xs text-muted">
          You can request the bill once all your orders are ready.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-center text-sm text-s-late">
          {error}
        </p>
      )}
    </div>
  );
}