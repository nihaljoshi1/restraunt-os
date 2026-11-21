import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

function getSecret(): string {
  const secret = process.env.QR_SIGNING_SECRET;
  if (!secret) throw new Error("QR_SIGNING_SECRET is not set");
  return secret;
}

export function signValue(payload: string): string {
  return createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url")
    .slice(0, 22);
}

export function verifySignature(payload: string, signature: string): boolean {
  const expected = Buffer.from(signValue(payload));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}