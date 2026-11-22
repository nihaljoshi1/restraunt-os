"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Banknote, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import {
  reopenOrdering,
  submitPayment,
} from "@/app/(customer)/(ordering)/bill/actions";

type Method = "upi" | "cash";

export function PaymentPanel({
  mode,
  upiUrl,
  checkoutUrl,
  qrDataUrl,
  pendingMethod,
}: {
  mode: "manual" | "demo";
  upiUrl: string;
  checkoutUrl: string | null;
  qrDataUrl: string;
  pendingMethod: Method | null;
}) {
  const router = useRouter();
  const [method, setMethod] = useState<Method>(pendingMethod ?? "upi");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await submitPayment(method);
        if (!result.ok) setError(result.message);
        router.refresh();
      } catch {
        setError("Could not reach the server. Please try again.");
      }
    });
  }

  function orderMore() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await reopenOrdering();
        if (result.ok) {
          router.push("/menu");
        } else {
          setError(result.message);
        }
      } catch {
        setError("Could not reach the server. Please try again.");
      }
    });
  }

  const choices: { value: Method; label: string; Icon: typeof Smartphone }[] = [
    { value: "upi", label: "UPI", Icon: Smartphone },
    { value: "cash", label: "Cash", Icon: Banknote },
  ];

  const demo = mode === "demo" && checkoutUrl !== null;

  return (
    <div className="mt-8">
      <h2 className="font-display text-xl">Pay by</h2>

      <div className="mt-3 grid grid-cols-2 gap-3">
        {choices.map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            aria-pressed={method === value}
            onClick={() => setMethod(value)}
            className={cn(
              "flex min-h-[var(--tap-min)] items-center justify-center gap-2 rounded-btn border font-medium",
              method === value
                ? "border-brand bg-raised text-brand"
                : "border-line text-muted"
            )}
          >
            <Icon aria-hidden className="size-5" />
            {label}
          </button>
        ))}
      </div>

      {pendingMethod && (
        <p
          role="status"
          className="mt-5 rounded-btn border border-line bg-raised p-3 text-sm"
        >
          {pendingMethod === "upi"
            ? "Waiting for staff to confirm your UPI payment. Please keep this screen open."
            : "A waiter will come to collect your cash payment."}
        </p>
      )}

      {method === "upi" ? (
        <div className="mt-5 flex flex-col items-center gap-4">
          <div className="rounded-card bg-white p-3">
            <Image
              src={qrDataUrl}
              alt={demo ? "Demo checkout QR code" : "UPI payment QR code"}
              width={240}
              height={240}
              unoptimized
            />
          </div>

          {demo ? (
            <>
              <a
                href={checkoutUrl}
                className="flex min-h-[var(--tap-min)] w-full items-center justify-center rounded-btn bg-brand font-semibold text-brand-fg"
              >
                Open demo checkout
              </a>
              <p className="text-center text-xs text-muted">
                Demo mode: scan with another phone or open it here. It is a
                simulated payment page, and no real money moves. This screen
                updates by itself once you finish.
              </p>
            </>
          ) : (
            <>
              <a
                href={upiUrl}
                className="flex min-h-[var(--tap-min)] w-full items-center justify-center rounded-btn border border-line bg-raised font-medium"
              >
                Open UPI app
              </a>
              <p className="text-center text-xs text-muted">
                Scan with another phone, or open your UPI app here. After you
                have paid, tap the button below.
              </p>
              <Button
                size="lg"
                className="w-full"
                disabled={pending}
                onClick={submit}
              >
                {pending ? "Sending..." : "I have paid"}
              </Button>
            </>
          )}
        </div>
      ) : (
        <div className="mt-5 flex flex-col gap-4">
          <p className="text-sm text-muted">
            A waiter will come to your table to collect cash.
          </p>
          <Button size="lg" className="w-full" disabled={pending} onClick={submit}>
            {pending ? "Sending..." : "Pay with cash"}
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-s-late">
          {error}
        </p>
      )}

      <Button
        variant="ghost"
        className="mt-6 w-full"
        disabled={pending || pendingMethod !== null}
        onClick={orderMore}
      >
        Order more
      </Button>
    </div>
  );
}