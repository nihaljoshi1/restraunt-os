"use server";

import { redirect } from "next/navigation";
import { verifyQrToken } from "@/lib/qr-token";
import { setSessionCookie, startSessionForTable } from "@/lib/session";

export async function startSession(token: string) {
  const parsed = verifyQrToken(token);
  if (!parsed) redirect(`/t/${encodeURIComponent(token)}`);

  const result = await startSessionForTable(parsed.tableNumber, parsed.version);
  if (!result) redirect(`/t/${encodeURIComponent(token)}`);

  await setSessionCookie(result.sessionId);
  redirect("/menu");
}