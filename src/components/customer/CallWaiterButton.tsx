"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { Bell, BellRing } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useCart } from "@/components/cart/CartProvider";
import { callWaiter } from "@/app/(customer)/(ordering)/waiter-call-actions";

type CallStatus = "none" | "open" | "attending";

export function CallWaiterButton() {
  const { sessionId, tableNumber } = useCart();
  const [status, setStatus] = useState<CallStatus>("none");
  const [coolingDown, setCoolingDown] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/waiter-call", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        status: CallStatus;
        retryAfterSeconds: number;
      };
      setStatus(data.status);
      setCoolingDown(data.retryAfterSeconds > 0);
    } catch {
      // offline: keep the last known state
    }
  }, []);

  useEffect(() => {
    if (!sessionId) return;

    // Deferred by one tick so the first fetch is not a synchronous state
    // update inside the effect body.
    const first = setTimeout(refresh, 0);
    const id = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 5000);

    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [sessionId, refresh]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirming && !dialog.open) dialog.showModal();
    if (!confirming && dialog.open) dialog.close();
  }, [confirming]);

  if (!sessionId) return null;

  const active = status !== "none";
  const label =
    status === "open"
      ? "Waiter called"
      : status === "attending"
        ? "Waiter on the way"
        : null;
  const Icon = active ? BellRing : Bell;

  function submit() {
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await callWaiter();
        if (result.ok) {
          setStatus("open");
          setConfirming(false);
        } else {
          setMessage(result.message);
        }
        refresh();
      } catch {
        setMessage("Could not reach the server. Please try again.");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        disabled={active || coolingDown}
        onClick={() => {
          setMessage(null);
          setConfirming(true);
        }}
        aria-label={
          label ?? (coolingDown ? "Call a waiter (available shortly)" : "Call a waiter")
        }
        className="flex min-h-[var(--tap-min)] items-center gap-2 rounded-btn border border-line bg-raised px-3 disabled:opacity-70"
      >
        <Icon aria-hidden className="size-5" />
        {label && <span className="text-xs">{label}</span>}
      </button>

      <dialog
        ref={dialogRef}
        onClose={() => setConfirming(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setConfirming(false);
        }}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-card border border-line bg-surface p-6 text-ink backdrop:bg-black/70"
      >
        <h2 className="font-display text-xl">Call a waiter?</h2>
        <p className="mt-2 text-sm text-muted">
          A waiter will come to Table {tableNumber}.
        </p>
        {message && (
          <p role="alert" className="mt-3 text-sm text-s-late">
            {message}
          </p>
        )}
        <div className="mt-5 flex gap-3">
          <Button className="flex-1" disabled={pending} onClick={submit}>
            {pending ? "Calling..." : "Call waiter"}
          </Button>
          <Button variant="secondary" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </div>
      </dialog>
    </>
  );
}