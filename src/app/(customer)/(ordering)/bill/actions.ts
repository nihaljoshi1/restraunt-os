"use server";

import { getCurrentSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

export type BillActionResult = { ok: true } | { ok: false; message: string };

const EXPIRED =
  "Your session has expired. Please scan the QR code on your table again.";
const GENERIC = "Something went wrong. Please try again.";

async function run(
  rpc: string,
  args: Record<string, unknown>,
  messages: Record<string, string>
): Promise<BillActionResult> {
  const session = await getCurrentSession();
  if (!session) return { ok: false, message: EXPIRED };

  const db = createAdminClient();
  const { data, error } = await db.rpc(rpc, {
    p_session_id: session.sessionId,
    ...args,
  });

  if (error || !data) {
    console.error(`${rpc} failed`, error);
    return { ok: false, message: GENERIC };
  }

  const result = data as { ok: boolean; code?: string };
  if (result.ok) return { ok: true };

  if (result.code === "SESSION_INVALID") return { ok: false, message: EXPIRED };
  return {
    ok: false,
    message: (result.code && messages[result.code]) || GENERIC,
  };
}

export async function requestBill(): Promise<BillActionResult> {
  return run("request_bill", {}, {
    ORDERS_IN_PROGRESS:
      "Some of your orders are still being prepared. You can request the bill once they are ready.",
    NOTHING_TO_PAY: "There is nothing to pay yet.",
  });
}

export async function reopenOrdering(): Promise<BillActionResult> {
  return run("reopen_ordering", {}, {
    ALREADY_SUBMITTED:
      "A payment is already in progress for this table. Please ask a waiter.",
  });
}

export async function submitPayment(
  method: "upi" | "cash"
): Promise<BillActionResult> {
  if (method !== "upi" && method !== "cash") {
    return { ok: false, message: GENERIC };
  }
  return run("submit_payment", { p_method: method }, {
    NOT_PAYING: "The bill has not been requested for this table.",
    ALREADY_PAID: "This bill is already paid.",
    NOTHING_TO_PAY: "There is nothing to pay.",
  });
}