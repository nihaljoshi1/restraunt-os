"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  Check,
  CreditCard,
  Info,
  Landmark,
  Loader,
  Smartphone,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";
import { completeDemoPayment } from "@/app/pay/[token]/actions";

type Step = "select" | "requesting" | "approval" | "success" | "failed";

type Props = {
  token: string;
  merchant: string;
  tableNumber: number;
  subtotalPaise: number;
  taxPaise: number;
  gstPercent: number;
  totalPaise: number;
  initialPaid: { reference: string; amountPaise: number } | null;
};

export function DemoCheckout({
  token,
  merchant,
  tableNumber,
  subtotalPaise,
  taxPaise,
  gstPercent,
  totalPaise,
  initialPaid,
}: Props) {
  const [step, setStep] = useState<Step>(initialPaid ? "success" : "select");
  const [reference, setReference] = useState<string | null>(
    initialPaid?.reference ?? null
  );
  const [paidAmount, setPaidAmount] = useState(
    initialPaid?.amountPaise ?? totalPaise
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Simulate the bank sending a request to the customer's UPI app
  useEffect(() => {
    if (step !== "requesting") return;
    const id = setTimeout(() => setStep("approval"), 2200);
    return () => clearTimeout(id);
  }, [step]);

  function approve() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await completeDemoPayment(token);
        if (result.ok) {
          setReference(result.reference);
          setPaidAmount(result.amountPaise);
          setStep("success");
        } else {
          setError(result.message);
          setStep("failed");
        }
      } catch {
        setError("Could not reach the server. Please try again.");
        setStep("failed");
      }
    });
  }

  const disabledMethods = [
    { label: "Cards", Icon: CreditCard },
    { label: "Netbanking", Icon: Landmark },
    { label: "Wallets", Icon: Wallet },
  ];

  return (
    <div className="w-full max-w-md">
      <div
        role="note"
        className="mb-4 flex items-start gap-2 rounded-btn bg-amber-100 p-3 text-sm text-amber-950"
      >
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        <p>
          <strong>Demo checkout.</strong> No real money moves. Never enter a
          real UPI PIN or card details on any website.
        </p>
      </div>

      <div className="overflow-hidden rounded-card border border-line bg-surface shadow-sm">
        <div className="flex items-center justify-between gap-4 bg-brand p-5 text-brand-fg">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-full bg-white/20 text-lg font-semibold">
              {merchant.charAt(0)}
            </span>
            <div>
              <p className="font-semibold leading-tight">{merchant}</p>
              <p className="text-sm opacity-80">Table {tableNumber} bill</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs opacity-80">Amount</p>
            <p className="text-2xl font-semibold tabular-nums">
              {formatPrice(step === "success" ? paidAmount : totalPaise)}
            </p>
          </div>
        </div>

        <div className="p-5" aria-live="polite">
          {step === "select" && (
            <div>
              <h1 className="text-sm font-medium text-muted">Choose a payment method</h1>

              <div className="mt-3 flex items-center gap-3 rounded-btn border-2 border-brand bg-raised p-4">
                <Smartphone aria-hidden className="size-6 text-brand" />
                <div>
                  <p className="font-medium">UPI</p>
                  <p className="text-sm text-muted">
                    Pay with any UPI app (simulated)
                  </p>
                </div>
              </div>

              <ul className="mt-3 space-y-2">
                {disabledMethods.map(({ label, Icon }) => (
                  <li
                    key={label}
                    className="flex items-center gap-3 rounded-btn border border-line p-4 text-muted opacity-70"
                  >
                    <Icon aria-hidden className="size-5" />
                    <span>{label}</span>
                    <span className="ml-auto text-xs">Not in this demo</span>
                  </li>
                ))}
              </ul>

              <dl className="mt-5 space-y-1.5 border-t border-line pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="tabular-nums">{formatPrice(subtotalPaise)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">GST {gstPercent}%</dt>
                  <dd className="tabular-nums">{formatPrice(taxPaise)}</dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={() => setStep("requesting")}
                className="mt-5 flex min-h-[var(--tap-min)] w-full items-center justify-center rounded-btn bg-brand font-semibold text-brand-fg transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Pay {formatPrice(totalPaise)}
              </button>
            </div>
          )}

          {step === "requesting" && (
            <div className="py-8 text-center">
              <Loader
                aria-hidden
                className="mx-auto size-10 text-brand motion-safe:animate-spin"
              />
              <p className="mt-5 font-medium">Requesting payment...</p>
              <p className="mt-1 text-sm text-muted">
                Sending a request to your UPI app (simulated)
              </p>
            </div>
          )}

          {step === "approval" && (
            <div className="py-2">
              <p className="text-sm font-medium text-muted">
                Simulated UPI app
              </p>
              <div className="mt-3 rounded-btn border border-line bg-raised p-4">
                <p className="text-sm text-muted">Payment request from</p>
                <p className="text-lg font-semibold">{merchant} (demo)</p>
                <p className="mt-2 text-2xl font-semibold tabular-nums">
                  {formatPrice(totalPaise)}
                </p>
              </div>
              <p className="mt-3 text-xs text-muted">
                This is a simulated approval. There is no PIN to enter.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setError("Payment declined in the demo UPI app.");
                    setStep("failed");
                  }}
                  className="min-h-[var(--tap-min)] rounded-btn border border-line font-medium disabled:opacity-50"
                >
                  Decline
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={approve}
                  className="min-h-[var(--tap-min)] rounded-btn bg-brand font-semibold text-brand-fg disabled:opacity-60"
                >
                  {pending ? "Approving..." : "Approve"}
                </button>
              </div>
            </div>
          )}

          {step === "success" && (
            <div className="py-6 text-center">
              <div className="animate-pop mx-auto flex size-16 items-center justify-center rounded-full bg-green-100 text-green-700">
                <Check aria-hidden className="size-9" />
              </div>
              <h1 className="mt-5 text-xl font-semibold">Payment successful</h1>
              <p className="mt-1 text-muted">
                {formatPrice(paidAmount)} paid to {merchant} (demo)
              </p>
              {reference && (
                <p className="mt-4 rounded-btn bg-raised px-3 py-2 font-mono text-xs text-muted">
                  Reference {reference}
                </p>
              )}
              <p className="mt-5 text-sm text-muted">
                You can close this page. Your table screen will update on its
                own.
              </p>
              <Link
                href="/bill"
                className="mt-4 inline-flex min-h-[var(--tap-min)] items-center justify-center rounded-btn border border-line px-6 font-medium"
              >
                Back to my table
              </Link>
            </div>
          )}

          {step === "failed" && (
            <div className="py-6 text-center">
              <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-red-100 text-red-700">
                <X aria-hidden className="size-9" />
              </div>
              <h1 className="mt-5 text-xl font-semibold">Payment failed</h1>
              <p role="alert" className="mt-1 text-muted">
                {error ?? "The payment could not be completed."}
              </p>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep("select");
                }}
                className={cn(
                  "mt-6 inline-flex min-h-[var(--tap-min)] items-center justify-center",
                  "rounded-btn bg-brand px-8 font-semibold text-brand-fg"
                )}
              >
                Try again
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-muted">
        Simulated checkout for a portfolio demo.
      </p>
    </div>
  );
}