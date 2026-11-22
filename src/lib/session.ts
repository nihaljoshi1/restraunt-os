import { cache } from "react";
import "server-only";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { signValue, verifySignature } from "@/lib/sign";

const COOKIE_NAME = "eo_session";
const SESSION_HOURS = 4;
const COOKIE_MAX_AGE_SEC = 6 * 60 * 60;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CurrentSession = {
  sessionId: string;
  tableId: string;
  tableNumber: number;
  status: "open" | "paying";
};

function newExpiry(): string {
  return new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000).toISOString();
}

export async function findActiveTable(tableNumber: number, version: number) {
  const db = createAdminClient();
  const { data, error } = await db
    .from("dining_tables")
    .select("id, table_number, qr_version, is_active")
    .eq("table_number", tableNumber)
    .maybeSingle();

  if (error) throw error;
  if (!data || !data.is_active || data.qr_version !== version) return null;
  return data as { id: string; table_number: number };
}

async function findOpenSession(tableId: string) {
  const db = createAdminClient();
  const { data, error } = await db
    .from("table_sessions")
    .select("id, expires_at")
    .eq("table_id", tableId)
    .in("status", ["open", "paying"])
    .maybeSingle();

  if (error) throw error;
  return data as { id: string; expires_at: string } | null;
}

export async function startSessionForTable(
  tableNumber: number,
  version: number
): Promise<{ sessionId: string; tableNumber: number } | null> {
  const table = await findActiveTable(tableNumber, version);
  if (!table) return null;

  const db = createAdminClient();
  const result = (sessionId: string) => ({
    sessionId,
    tableNumber: table.table_number,
  });

  const existing = await findOpenSession(table.id);
  if (existing) {
    // Still valid: this phone joins the table's session.
    if (new Date(existing.expires_at) > new Date()) return result(existing.id);

    // Expired. If it has orders, staff must close it by confirming payment,
    // so keep it alive. If it is empty, close it and start fresh.
    const { count, error } = await db
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("session_id", existing.id);
    if (error) throw error;

    if (count && count > 0) {
      await db
        .from("table_sessions")
        .update({ expires_at: newExpiry() })
        .eq("id", existing.id);
      return result(existing.id);
    }

    await db
      .from("table_sessions")
      .update({ status: "closed", closed_at: new Date().toISOString() })
      .eq("id", existing.id);
  }

  const { data, error } = await db
    .from("table_sessions")
    .insert({ table_id: table.id, expires_at: newExpiry() })
    .select("id")
    .single();

  if (error) {
    // Two phones tapped at the same moment: the unique index let one win.
    if (error.code === "23505") {
      const raced = await findOpenSession(table.id);
      if (raced) return result(raced.id);
    }
    throw error;
  }

  return result(data.id);
}

export async function setSessionCookie(sessionId: string) {
  const store = await cookies();
  store.set(COOKIE_NAME, `${sessionId}.${signValue(`session:${sessionId}`)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SEC,
  });
}

export const getCurrentSession = cache(
  async (): Promise<CurrentSession | null> => {
    const store = await cookies();
    const raw = store.get(COOKIE_NAME)?.value;
    if (!raw) return null;

    const dot = raw.indexOf(".");
    if (dot < 1) return null;

    const sessionId = raw.slice(0, dot);
    const signature = raw.slice(dot + 1);
    if (!UUID_RE.test(sessionId)) return null;
    if (!verifySignature(`session:${sessionId}`, signature)) return null;

    const db = createAdminClient();
    const { data, error } = await db
      .from("table_sessions")
      .select("id, status, expires_at, table_id, dining_tables(table_number)")
      .eq("id", sessionId)
      .maybeSingle();

    if (error) throw error;
    if (!data || data.status === "closed") return null;
    if (new Date(data.expires_at) <= new Date()) return null;

    const table = Array.isArray(data.dining_tables)
      ? data.dining_tables[0]
      : data.dining_tables;
    if (!table) return null;

    return {
      sessionId: data.id,
      tableId: data.table_id,
      tableNumber: table.table_number,
      status: data.status,
    };
  }
);

async function readSessionCookie(): Promise<string | null> {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  if (!raw) return null;

  const dot = raw.indexOf(".");
  if (dot < 1) return null;

  const sessionId = raw.slice(0, dot);
  const signature = raw.slice(dot + 1);
  if (!UUID_RE.test(sessionId)) return null;
  if (!verifySignature(`session:${sessionId}`, signature)) return null;
  return sessionId;
}

export type BillSession = {
  sessionId: string;
  tableNumber: number;
  status: "open" | "paying" | "closed";
};

// Like getCurrentSession, but a session closed within the last 30 minutes is
// still returned so the customer sees "Payment received" after staff confirm.
export const getSessionForBill = cache(
  async (): Promise<BillSession | null> => {
    const sessionId = await readSessionCookie();
    if (!sessionId) return null;

    const db = createAdminClient();
    const { data, error } = await db
      .from("table_sessions")
      .select("id, status, expires_at, closed_at, dining_tables(table_number)")
      .eq("id", sessionId)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    const table = Array.isArray(data.dining_tables)
      ? data.dining_tables[0]
      : data.dining_tables;
    if (!table) return null;

    if (data.status === "closed") {
      const closedAt = data.closed_at ? new Date(data.closed_at).getTime() : 0;
      if (Date.now() - closedAt > 30 * 60 * 1000) return null;
    } else if (new Date(data.expires_at) <= new Date()) {
      return null;
    }

    return {
      sessionId: data.id,
      tableNumber: table.table_number,
      status: data.status,
    };
  }
);