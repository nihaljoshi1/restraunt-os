import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { signValue } from "@/lib/sign";

// Behind a trusted proxy such as Vercel, x-forwarded-for is set by the platform.
// On a server you run yourself, make sure your proxy overwrites it.
async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return h.get("x-real-ip") ?? "unknown";
}

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfter: number };

export async function rateLimit(
  scope: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const ip = await getClientIp();
  // Store a keyed hash, never the raw IP address
  const key = `${scope}:${signValue(`ip:${ip}`)}`;

  const db = createAdminClient();
  const { data, error } = await db.rpc("check_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });

  // Fail open: a broken limiter should not take the restaurant offline
  if (error || !data) {
    console.error("rate limit check failed", error);
    return { allowed: true };
  }

  const result = data as { allowed: boolean; retry_after?: number };
  return result.allowed
    ? { allowed: true }
    : { allowed: false, retryAfter: result.retry_after ?? 60 };
}