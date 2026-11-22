"use server";

import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Replace control characters and collapse whitespace.
function clean(value: string): string {
  let out = "";
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    out += code < 32 || code === 127 ? " " : ch;
  }
  return out.replace(/\s+/g, " ").trim();
}

const InputSchema = z.object({
  clientRequestId: z.string().regex(/^[a-f0-9]{32}$/),
  orderNote: z.string().max(280).transform(clean),
  lines: z
    .array(
      z.object({
        menuItemId: z.string().regex(UUID_RE),
        quantity: z.number().int().min(1).max(20),
        note: z.string().max(140).transform(clean),
      })
    )
    .min(1)
    .max(30),
});

export type PlaceOrderErrorCode =
  | "SESSION_INVALID"
  | "BILL_REQUESTED"
  | "RATE_LIMITED"
  | "TOO_MANY_PENDING"
  | "TOO_LARGE"
  | "ITEM_UNAVAILABLE"
  | "INVALID_INPUT"
  | "SERVER_ERROR";

export type PlaceOrderResult =
  | { ok: true; orderId: string; orderNumber: number; totalPaise: number }
  | { ok: false; code: PlaceOrderErrorCode; message: string; items?: string[] };

const MESSAGES: Record<Exclude<PlaceOrderErrorCode, "ITEM_UNAVAILABLE">, string> = {
  SESSION_INVALID:
    "Your session has expired. Please scan the QR code on your table again.",
  BILL_REQUESTED:
    "The bill has been requested for this table. Please ask staff to add more items.",
  RATE_LIMITED:
    "Too many orders in a short time. Please wait a few minutes or ask staff.",
  TOO_MANY_PENDING:
    "Your table already has 3 orders waiting for the kitchen. Please wait until they are accepted.",
  TOO_LARGE: "That is a very large order. Please split it or ask staff for help.",
  INVALID_INPUT:
    "Something is wrong with your order. Please review it and try again.",
  SERVER_ERROR: "Something went wrong on our side. Please try again.",
};

function fail(code: PlaceOrderErrorCode, items?: string[]): PlaceOrderResult {
  if (code === "ITEM_UNAVAILABLE") {
    const names = items ?? [];
    return {
      ok: false,
      code,
      items: names,
      message: names.length
        ? `Sorry, ${names.join(", ")} is no longer available. Please remove it from your order.`
        : "Some items are no longer available.",
    };
  }
  return { ok: false, code, message: MESSAGES[code] };
}

type RpcResult =
  | { ok: true; order_id: string; order_number: number; total_paise: number }
  | { ok: false; code: string; items?: string[] };

const KNOWN_CODES: PlaceOrderErrorCode[] = [
  "SESSION_INVALID",
  "BILL_REQUESTED",
  "RATE_LIMITED",
  "TOO_MANY_PENDING",
  "TOO_LARGE",
  "ITEM_UNAVAILABLE",
  "INVALID_INPUT",
];

export async function placeOrder(raw: unknown): Promise<PlaceOrderResult> {
  const parsed = InputSchema.safeParse(raw);
  if (!parsed.success) return fail("INVALID_INPUT");

  const session = await getCurrentSession();
  const limit = await rateLimit("place-order", 60, 600);
  if (!limit.allowed) return fail("RATE_LIMITED");
  if (!session) return fail("SESSION_INVALID");

  const db = createAdminClient();
  const { data, error } = await db.rpc("place_order", {
    p_session_id: session.sessionId,
    p_client_request_id: parsed.data.clientRequestId,
    p_order_note: parsed.data.orderNote,
    p_items: parsed.data.lines.map((l) => ({
      menu_item_id: l.menuItemId,
      quantity: l.quantity,
      note: l.note,
    })),
  });

  if (error || !data) {
    console.error("place_order failed", error);
    return fail("SERVER_ERROR");
  }

  const result = data as RpcResult;

  if (result.ok) {
    return {
      ok: true,
      orderId: result.order_id,
      orderNumber: result.order_number,
      totalPaise: result.total_paise,
    };
  }

  const code = KNOWN_CODES.includes(result.code as PlaceOrderErrorCode)
    ? (result.code as PlaceOrderErrorCode)
    : "SERVER_ERROR";
  return fail(code, result.items);
}