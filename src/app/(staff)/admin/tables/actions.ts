"use server";

import { getStaff } from "@/lib/staff";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RotateResult = { ok: true } | { ok: false; message: string };

export async function rotateTableQr(tableId: string): Promise<RotateResult> {
  if (!UUID_RE.test(tableId)) return { ok: false, message: "Invalid request." };

  const staff = await getStaff();
  if (!staff || staff.role !== "owner") {
    return { ok: false, message: "Only the owner can do that." };
  }

  const db = createAdminClient();
  const { data, error } = await db
    .from("dining_tables")
    .select("qr_version")
    .eq("id", tableId)
    .single();

  if (error || !data) return { ok: false, message: "Table not found." };

  const { error: updateError } = await db
    .from("dining_tables")
    .update({ qr_version: (data as { qr_version: number }).qr_version + 1 })
    .eq("id", tableId);

  if (updateError) {
    console.error("rotateTableQr failed", updateError);
    return { ok: false, message: "Something went wrong. Try again." };
  }

  return { ok: true };
}