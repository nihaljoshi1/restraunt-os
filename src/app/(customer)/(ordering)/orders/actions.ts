"use server";

import { getCurrentSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CancelResult = { ok: true } | { ok: false; message: string };

export async function cancelOrder(orderId: string): Promise<CancelResult> {
  if (!UUID_RE.test(orderId)) {
    return { ok: false, message: "That order could not be found." };
  }

  const session = await getCurrentSession();
  if (!session) {
    return {
      ok: false,
      message: "Your session has expired. Please scan the QR code on your table again.",
    };
  }

  const db = createAdminClient();
  const { data, error } = await db.rpc("cancel_order", {
    p_session_id: session.sessionId,
    p_order_id: orderId,
  });

  if (error || !data) {
    console.error("cancel_order failed", error);
    return { ok: false, message: "Something went wrong. Please try again." };
  }

  if ((data as { ok: boolean }).ok) return { ok: true };

  return {
    ok: false,
    message:
      "The kitchen has already accepted this order, so it cannot be cancelled here. Please ask a waiter.",
  };
}