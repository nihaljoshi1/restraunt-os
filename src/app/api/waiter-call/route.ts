import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

const COOLDOWN_SECONDS = 60;
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const none = { status: "none", retryAfterSeconds: 0 };

  const session = await getCurrentSession();
  if (!session) return NextResponse.json(none, { headers: NO_STORE });

  const db = createAdminClient();
  const { data, error } = await db
    .from("waiter_calls")
    .select("status, created_at")
    .eq("session_id", session.sessionId)
    .order("created_at", { ascending: false })
    .limit(1);

  if (error || !data || data.length === 0) {
    return NextResponse.json(none, { headers: NO_STORE });
  }

  const latest = data[0] as { status: string; created_at: string };
  const active = latest.status === "open" || latest.status === "attending";
  const elapsed = (Date.now() - new Date(latest.created_at).getTime()) / 1000;

  return NextResponse.json(
    {
      status: active ? latest.status : "none",
      retryAfterSeconds: active
        ? 0
        : Math.max(0, Math.ceil(COOLDOWN_SECONDS - elapsed)),
    },
    { headers: NO_STORE }
  );
}