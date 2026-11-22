import { NextResponse } from "next/server";
import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from "pdf-lib";
import QRCode from "qrcode";
import { getStaff } from "@/lib/staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { createQrToken } from "@/lib/qr-token";
import { getBaseUrl } from "@/lib/base-url";
import { brand } from "@/lib/brand";

// A4 in points, four cards per page
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 36;
const GAP = 18;
const CARD_W = (PAGE_W - 2 * MARGIN - GAP) / 2;
const CARD_H = (PAGE_H - 2 * MARGIN - GAP) / 2;
const QR_SIZE = 160;

const GOLD = rgb(0.784, 0.663, 0.416);
const INK = rgb(0.09, 0.08, 0.06);
const GREY = rgb(0.45, 0.45, 0.45);
const LINE = rgb(0.8, 0.8, 0.8);

// Standard PDF fonts only cover basic Latin, so strip anything else.
function ascii(value: string): string {
  let out = "";
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    if (code >= 32 && code <= 126) out += ch;
  }
  return out;
}

function centerText(
  page: PDFPage,
  text: string,
  font: PDFFont,
  size: number,
  centerX: number,
  y: number,
  color = INK
) {
  const safe = ascii(text);
  const width = font.widthOfTextAtSize(safe, size);
  page.drawText(safe, { x: centerX - width / 2, y, size, font, color });
}

function drawCard(
  page: PDFPage,
  x: number,
  y: number,
  tableNumber: number,
  qr: PDFImage,
  bold: PDFFont,
  regular: PDFFont
) {
  const top = y + CARD_H;
  const cx = x + CARD_W / 2;

  page.drawRectangle({
    x,
    y,
    width: CARD_W,
    height: CARD_H,
    borderColor: LINE,
    borderWidth: 0.75,
  });
  page.drawRectangle({ x, y: top - 10, width: CARD_W, height: 10, color: GOLD });

  centerText(page, brand.name, bold, 20, cx, top - 46);
  centerText(page, "TABLE", regular, 11, cx, top - 74, GREY);
  centerText(page, String(tableNumber), bold, 64, cx, top - 140);

  page.drawImage(qr, {
    x: cx - QR_SIZE / 2,
    y: top - 158 - QR_SIZE,
    width: QR_SIZE,
    height: QR_SIZE,
  });

  centerText(page, "Scan to view the menu and order", regular, 11, cx, y + 44);
  centerText(page, brand.demoNotice, regular, 7, cx, y + 14, GREY);
}

export async function GET() {
  const staff = await getStaff();
  if (!staff || staff.role !== "owner") {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const db = createAdminClient();
  const { data, error } = await db
    .from("dining_tables")
    .select("table_number, qr_version")
    .eq("is_active", true)
    .order("table_number");

  if (error || !data || data.length === 0) {
    return new NextResponse("No tables found", { status: 404 });
  }

  const tables = data as { table_number: number; qr_version: number }[];
  const base = await getBaseUrl();

  const doc = await PDFDocument.create();
  doc.setTitle(`${brand.name} table QR codes`);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);

  let page: PDFPage | null = null;

  for (let i = 0; i < tables.length; i++) {
    const slot = i % 4;

    if (slot === 0) {
      page = doc.addPage([PAGE_W, PAGE_H]);
      centerText(
        page,
        `Cut along the grey lines. QR codes point to ${base}`,
        regular,
        7,
        PAGE_W / 2,
        18,
        GREY
      );
    }

    const table = tables[i];
    const url = `${base}/t/${createQrToken(table.table_number, table.qr_version)}`;
    const png = await QRCode.toBuffer(url, {
      errorCorrectionLevel: "M",
      margin: 4,
      width: 720,
      color: { dark: "#000000", light: "#FFFFFF" },
    });
    const image = await doc.embedPng(png);

    const col = slot % 2;
    const row = Math.floor(slot / 2);
    const x = MARGIN + col * (CARD_W + GAP);
    const y = PAGE_H - MARGIN - CARD_H - row * (CARD_H + GAP);

    if (page) drawCard(page, x, y, table.table_number, image, bold, regular);
  }

  const bytes = await doc.save();

  return new NextResponse(new Uint8Array(bytes) as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="table-qr-sheet.pdf"',
      "Cache-Control": "no-store",
    },
  });
}