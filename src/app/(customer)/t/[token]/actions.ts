"use server";

import { redirect } from "next/navigation";
import { verifyQrToken } from "@/lib/qr-token";
import { rateLimit } from "@/lib/rate-limit";
import { setSessionCookie, startSessionForTable } from "@/lib/session";

export async function startSession(token: string) {
  const parsed = verifyQrToken(token);
  if (!parsed) redirect(`/t/${encodeURIComponent(token)}`);

  // Generous: a whole restaurant can share one public IP on guest Wi-Fi
  const limit = await rateLimit("start-session", 30, 600);
  if (!limit.allowed) redirect(`/t/${encodeURIComponent(token)}?error=busy`);

  const result = await startSessionForTable(parsed.tableNumber, parsed.version);
  if (!result) redirect(`/t/${encodeURIComponent(token)}`);

  await setSessionCookie(result.sessionId);
  redirect("/menu");
}