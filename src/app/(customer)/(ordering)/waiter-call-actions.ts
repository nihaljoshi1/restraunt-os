"use server";

import { getCurrentSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

export type CallResult = { ok: true } | { ok: false; message: string };

const EXPIRED =
  "Your session has expired. Please scan the QR code on your table again.";

export async function callWaiter(): Promise<CallResult> {
  const session = await getCurrentSession();
  if (!session) return { ok: false, message: EXPIRED };
  const limit = await rateLimit("call-waiter", 30, 600);
  if (!limit.allowed) {
    return { ok: false, message: "Too many requests. Please wait a moment." };
  }

  const db = createAdminClient();
  const { data, error } = await db.rpc("call_waiter", {
    p_session_id: session.sessionId,
  });

  if (error || !data) {
    console.error("call_waiter failed", error);
    return { ok: false, message: "Something went wrong. Please try again." };
  }

  const result = data as { ok: boolean; code?: string; retry_after?: number };
  if (result.ok) return { ok: true };

  if (result.code === "COOLDOWN") {
    return {
      ok: false,
      message: `You called a waiter a moment ago. Please wait ${result.retry_after ?? 60} seconds.`,
    };
  }
  if (result.code === "RATE_LIMITED") {
    return {
      ok: false,
      message: "Too many calls. Please ask a member of staff in person.",
    };
  }
  if (result.code === "SESSION_INVALID") return { ok: false, message: EXPIRED };

  return { ok: false, message: "Something went wrong. Please try again." };
}