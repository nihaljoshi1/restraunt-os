"use server";

import { getStaff, type Staff } from "@/lib/staff";
import { createAdminClient } from "@/lib/supabase/admin";

export type CallAction = "attend" | "resolve";
export type CallActionResult = { ok: true } | { ok: false; message: string };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type WaiterAuth = { ok: true; staff: Staff } | { ok: false; message: string };

async function requireWaiter(): Promise<WaiterAuth> {
  const staff = await getStaff();
  if (!staff) return { ok: false, message: "Please sign in again." };
  if (staff.role !== "waiter" && staff.role !== "owner") {
    return { ok: false, message: "Your role cannot do that." };
  }
  return { ok: true, staff };
}

export async function waiterCallAction(
  callId: string,
  action: CallAction
): Promise<CallActionResult> {
  if (!UUID_RE.test(callId) || (action !== "attend" && action !== "resolve")) {
    return { ok: false, message: "Invalid request." };
  }

  const auth = await requireWaiter();
  if (!auth.ok) return { ok: false, message: auth.message };

  const db = createAdminClient();
  const { data, error } = await db.rpc("staff_transition_call", {
    p_call_id: callId,
    p_action: action,
    p_staff_id: auth.staff.id,
  });

  if (error || !data) {
    console.error("staff_transition_call failed", error);
    return { ok: false, message: "Something went wrong. Try again." };
  }

  const result = data as { ok: boolean; status?: string };
  if (result.ok) return { ok: true };

  return {
    ok: false,
    message:
      result.status === "attending"
        ? "A colleague is already attending this table."
        : result.status === "resolved"
          ? "This call was already resolved."
          : "This call could not be changed.",
  };
}

export async function confirmPayment(
  sessionId: string,
  method: "upi" | "cash" | null
): Promise<CallActionResult> {
  if (
    !UUID_RE.test(sessionId) ||
    (method !== null && method !== "upi" && method !== "cash")
  ) {
    return { ok: false, message: "Invalid request." };
  }

  const auth = await requireWaiter();
  if (!auth.ok) return { ok: false, message: auth.message };

  const db = createAdminClient();
  const { data, error } = await db.rpc("staff_confirm_payment", {
    p_session_id: sessionId,
    p_method: method,
    p_staff_id: auth.staff.id,
  });

  if (error || !data) {
    console.error("staff_confirm_payment failed", error);
    return { ok: false, message: "Something went wrong. Try again." };
  }

  const result = data as { ok: boolean; code?: string };
  if (result.ok) return { ok: true };

  return {
    ok: false,
    message:
      result.code === "NOT_PAYING"
        ? "This table is no longer waiting to pay."
        : result.code === "INVALID_INPUT"
          ? "Choose how the customer paid."
          : "This payment could not be confirmed.",
  };
}

export async function rejectPayment(
  sessionId: string
): Promise<CallActionResult> {
  if (!UUID_RE.test(sessionId)) {
    return { ok: false, message: "Invalid request." };
  }

  const auth = await requireWaiter();
  if (!auth.ok) return { ok: false, message: auth.message };

  const db = createAdminClient();
  const { data, error } = await db.rpc("staff_reject_payment", {
    p_session_id: sessionId,
  });

  if (error || !data) {
    console.error("staff_reject_payment failed", error);
    return { ok: false, message: "Something went wrong. Try again." };
  }

  const result = data as { ok: boolean };
  return result.ok
    ? { ok: true }
    : { ok: false, message: "There was no pending payment to reject." };
}