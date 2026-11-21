"use server";

import { getStaff, type StaffRole } from "@/lib/staff";
import { createAdminClient } from "@/lib/supabase/admin";

export type OrderAction = "accept" | "ready" | "served" | "cancel";
export type TransitionResult = { ok: true } | { ok: false; message: string };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALLOWED: Record<OrderAction, StaffRole[]> = {
  accept: ["kitchen", "owner"],
  ready: ["kitchen", "owner"],
  served: ["kitchen", "waiter", "owner"],
  cancel: ["kitchen", "waiter", "owner"],
};

export async function getServerTime(): Promise<number> {
  return Date.now();
}

export async function transitionOrder(
  orderId: string,
  action: OrderAction
): Promise<TransitionResult> {
  if (!UUID_RE.test(orderId) || !(action in ALLOWED)) {
    return { ok: false, message: "Invalid request." };
  }

  const staff = await getStaff();
  if (!staff) return { ok: false, message: "Please sign in again." };
  if (!ALLOWED[action].includes(staff.role)) {
    return { ok: false, message: "Your role cannot do that." };
  }

  const db = createAdminClient();
  const { data, error } = await db.rpc("staff_transition_order", {
    p_order_id: orderId,
    p_action: action,
  });

  if (error || !data) {
    console.error("staff_transition_order failed", error);
    return { ok: false, message: "Something went wrong. Try again." };
  }

  const result = data as { ok: boolean; status?: string };
  if (result.ok) return { ok: true };

  return {
    ok: false,
    message: result.status
      ? `This order is now "${result.status}". The board will update.`
      : "This order could not be changed.",
  };
}

export async function setItemAvailability(
  itemId: string,
  available: boolean
): Promise<TransitionResult> {
  if (!UUID_RE.test(itemId) || typeof available !== "boolean") {
    return { ok: false, message: "Invalid request." };
  }

  const staff = await getStaff();
  if (!staff) return { ok: false, message: "Please sign in again." };
  if (staff.role !== "kitchen" && staff.role !== "owner") {
    return { ok: false, message: "Your role cannot do that." };
  }

  const db = createAdminClient();
  const { error } = await db
    .from("menu_items")
    .update({ is_available: available })
    .eq("id", itemId);

  if (error) {
    console.error("setItemAvailability failed", error);
    return { ok: false, message: "Something went wrong. Try again." };
  }

  return { ok: true };
}