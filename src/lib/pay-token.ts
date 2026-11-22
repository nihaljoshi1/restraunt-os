import "server-only";
import { signValue, verifySignature } from "@/lib/sign";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET_MS = 10 * 60 * 1000;

export function createPayToken(sessionId: string): string {
  // Valid for 30 to 40 minutes, stable within each 10 minute bucket
  const expiresAt = (Math.floor(Date.now() / BUCKET_MS) + 4) * BUCKET_MS;
  const payload = `${sessionId}.${expiresAt}`;
  return `${payload}.${signValue(`pay:${payload}`)}`;
}

export function verifyPayToken(token: string): { sessionId: string } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [sessionId, expiresAt, signature] = parts;
  if (!UUID_RE.test(sessionId) || !/^\d{10,14}$/.test(expiresAt)) return null;
  if (!verifySignature(`pay:${sessionId}.${expiresAt}`, signature)) return null;
  if (Number(expiresAt) < Date.now()) return null;

  return { sessionId };
}