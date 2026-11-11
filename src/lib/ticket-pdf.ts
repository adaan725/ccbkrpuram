// Builds the entry ticket as an A4 PDF (pdf-lib). Isomorphic: no browser or
// Node APIs, so it runs in the ticket-pdf server route on the edge runtime.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface TicketPdfData {
  festName: string;
  dates: string;
  venue: string;
  logoBytes?: Uint8Array | null;
  eventName: string;
  leaderName: string;
  teamName?: string | null;
  ref: string;
  ticketCode: string;
  participants: number;
  /** QR module matrix: qrModules.size × qrModules.size, truthy = dark module. */
  qrModules: { size: number; data: Uint8Array };
  members: string[];
  instructions?: string;
}

const NAVY = rgb(0x0b / 255, 0x12 / 255, 0x2a / 255);
const INK = rgb(0x11 / 255, 0x18 / 255, 0x27 / 255);
const MUTED = rgb(0x55 / 255, 0x5c / 255, 0x6e / 255);
const LINE = rgb(0x88 / 255, 0x8f / 255, 0xa3 / 255);

function wrap(text: string, max: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max) {
      if (cur) lines.push(cur);
      cur = w;
    } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Sanitizes and normalizes text for WinAnsi encoding used by pdf-lib's standard fonts.
 * WinAnsi (Windows-1252) does not include Unicode characters such as ₹ (U+20B9),
 * emojis, arrows, or certain non-Latin symbols, which cause pdf-lib to throw:
 * "WinAnsi cannot encode '<char>' (0x...)"
 */
export function sanitizeForPdf(text: string, allowedCodes?: Set<number>): string {
  if (!text) return "";
  const preprocessed = text
    .replace(/₹\s*/g, "Rs. ")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/→/g, "->")
    .replace(/←/g, "<-")
    .replace(/[★☆]/g, "*")
    .replace(/[✓✔]/g, "[ok]")
    .replace(/[✗✘]/g, "[x]");

  if (!allowedCodes) return preprocessed;

  return Array.from(preprocessed)
    .filter((char) => {
      const code = char.codePointAt(0);
      return code != null && allowedCodes.has(code);
    })
    .join("")
    .trim();
}

export async function buildTicketPdf(d: TicketPdfData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]); // A4 portrait
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const allowed = new Set(font.getCharacterSet());
  const clean = (s: string | undefined | null) => sanitizeForPdf(s ?? "", allowed);

  const { width, height } = page.getSize();
  const M = 48; // margin

  const festName = clean(d.festName).toUpperCase();
  const dates = clean(d.dates);
  const venue = clean(d.venue);
  const eventName = clean(d.eventName);
  const leaderName = clean(d.leaderName);
  const teamName = d.teamName ? clean(d.teamName) : null;
  const ref = clean(d.ref);
  const ticketCode = clean(d.ticketCode);
  const members = (d.members ?? []).map(clean).filter(Boolean);
  const instructions = clean(d.instructions);

  // Header band
  page.drawRectangle({ x: 0, y: height - 120, width, height: 120, color: NAVY });
  let hx = M;
  if (d.logoBytes?.length) {
    try {
      const img = d.logoBytes[0] === 0x89 ? await pdf.embedPng(d.logoBytes) : await pdf.embedJpg(d.logoBytes);
      const s = 56 / img.height;
      page.drawImage(img, { x: M, y: height - 92, width: img.width * s, height: 56 });
      hx = M + img.width * s + 14;
    } catch {
      /* logo optional */
    }
  }
  page.drawText(festName, { x: hx, y: height - 66, size: 24, font: bold, color: rgb(1, 1, 1) });
  page.drawText(`${dates}  ·  ${venue}`, { x: hx, y: height - 88, size: 10, font, color: rgb(0.75, 0.8, 0.95) });

  let y = height - 160;
  page.drawText("ENTRY TICKET", { x: M, y, size: 11, font: bold, color: MUTED });
  y -= 30;
  page.drawText(eventName, { x: M, y, size: 26, font: bold, color: INK });
  y -= 34;

  const rows: [string, string][] = [
    [teamName ? "Team leader" : "Participant", leaderName],
    ...(teamName ? [["Team", teamName] as [string, string]] : []),
    ["Registration ID", ref],
    ["Ticket ID", ticketCode],
    ["Participants", String(d.participants)],
    ["Payment", "Verified"],
  ];
  for (const [k, v] of rows) {
    page.drawText(k.toUpperCase(), { x: M, y, size: 8, font: bold, color: MUTED });
    page.drawText(v, { x: M + 130, y, size: 12, font, color: INK });
    y -= 24;
  }

  if (members.length > 1) {
    y -= 6;
    page.drawText("TEAM MEMBERS", { x: M, y, size: 8, font: bold, color: MUTED });
    y -= 16;
    for (const line of wrap(members.join(", "), 70)) {
      page.drawText(line, { x: M, y, size: 10, font, color: INK });
      y -= 14;
    }
  }

  // QR code drawn as vector modules (no PNG encoder needed on the edge runtime)
  const qrSize = 170;
  const qrX = width - M - qrSize;
  const qrY = height - 160 - qrSize;
  page.drawRectangle({ x: qrX - 10, y: qrY - 10, width: qrSize + 20, height: qrSize + 20, borderColor: LINE, borderWidth: 1 });
  page.drawRectangle({ x: qrX, y: qrY, width: qrSize, height: qrSize, color: rgb(1, 1, 1) });
  const cell = qrSize / d.qrModules.size;
  for (let row = 0; row < d.qrModules.size; row++) {
    for (let col = 0; col < d.qrModules.size; col++) {
      if (d.qrModules.data[row * d.qrModules.size + col]) {
        page.drawRectangle({
          x: qrX + col * cell,
          y: qrY + qrSize - (row + 1) * cell,
          width: cell + 0.2,
          height: cell + 0.2,
          color: rgb(0, 0, 0),
        });
      }
    }
  }
  page.drawText("Show at the entrance", { x: qrX + 8, y: qrY - 26, size: 9, font, color: MUTED });

  // Instructions + footer
  let fy = 220;
  if (instructions) {
    page.drawText("EVENT INSTRUCTIONS", { x: M, y: fy, size: 8, font: bold, color: MUTED });
    fy -= 16;
    for (const line of wrap(instructions, 95)) {
      page.drawText(line, { x: M, y, size: 9, font, color: INK });
      fy -= 13;
    }
  }
  page.drawLine({ start: { x: M, y: 120 }, end: { x: width - M, y: 120 }, thickness: 0.5, color: LINE });
  page.drawText("Keep this ticket private — anyone with the QR could use your entry. Carry a valid college ID.", {
    x: M, y: 102, size: 9, font, color: MUTED,
  });
  page.drawText("Fees once paid are non-refundable. Decisions of the judges are final.", { x: M, y: 88, size: 9, font, color: MUTED });

  return pdf.save();
}
