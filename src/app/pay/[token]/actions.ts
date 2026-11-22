"use server";

import { randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyPayToken } from "@/lib/pay-token";

export type DemoPayResult =
  | { ok: true; reference: string; amountPaise: number }
  | { ok: false; message: string };

export async function completeDemoPayment(token: string): Promise<DemoPayResult> {
  const parsed = verifyPayToken(token);
  if (!parsed) {
    return { ok: false, message: "This payment link is invalid or has expired." };
  }

  const reference = `pay_demo_${randomBytes(5).toString("hex")}`;

  const db = createAdminClient();
  const { data, error } = await db.rpc("demo_gateway_pay", {
    p_session_id: parsed.sessionId,
    p_ref: reference,
  });

  if (error || !data) {
    console.error("demo_gateway_pay failed", error);
    return { ok: false, message: "Something went wrong. Please try again." };
  }

  const result = data as {
    ok: boolean;
    code?: string;
    reference?: string;
    amount_paise?: number;
  };

  if (result.ok) {
    return {
      ok: true,
      reference: result.reference ?? reference,
      amountPaise: result.amount_paise ?? 0,
    };
  }

  return {
    ok: false,
    message:
      result.code === "MODE_DISABLED"
        ? "Demo payments are turned off."
        : result.code === "NOT_PAYING"
          ? "No bill is waiting for payment at this table."
          : "This payment could not be completed.",
  };
}