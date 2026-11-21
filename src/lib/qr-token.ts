import "server-only";
import { signValue, verifySignature } from "@/lib/sign";

export function createQrToken(tableNumber: number, version: number): string {
  const payload = `${tableNumber}.${version}`;
  return `${payload}.${signValue(payload)}`;
}

export function verifyQrToken(
  token: string
): { tableNumber: number; version: number } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [tableNumber, version, signature] = parts;
  if (!/^\d{1,4}$/.test(tableNumber) || !/^\d{1,4}$/.test(version)) return null;
  if (!verifySignature(`${tableNumber}.${version}`, signature)) return null;

  return { tableNumber: Number(tableNumber), version: Number(version) };
}