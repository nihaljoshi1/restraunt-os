import "server-only";
import QRCode from "qrcode";

export function buildUpiUrl(input: {
  vpa: string;
  payeeName: string;
  amountPaise: number;
  note: string;
}): string {
  const params: [string, string][] = [
    ["pa", input.vpa],
    ["pn", input.payeeName],
    ["am", (input.amountPaise / 100).toFixed(2)],
    ["cu", "INR"],
    ["tn", input.note],
  ];
  const query = params
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");
  return `upi://pay?${query}`;
}

// Black on white SVG, so every scanner can read it inside the dark theme.
export async function upiQrDataUrl(text: string): Promise<string> {
  const svg = await QRCode.toString(text, {
    type: "svg",
    errorCorrectionLevel: "L",
    margin: 2,
    color: { dark: "#000000", light: "#FFFFFF" },
  });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}