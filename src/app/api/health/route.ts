import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Called once a day by Vercel Cron so the free Supabase project stays awake.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const db = createAdminClient();
  const { error } = await db.from("settings").select("id").eq("id", 1).single();

  if (error) return NextResponse.json({ ok: false }, { status: 500 });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}