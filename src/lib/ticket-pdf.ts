// Builds the entry ticket as an A4 PDF in the browser (pdf-lib + qrcode).
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface TicketPdfData {
  festName: string;
  dates: string;
  venue: string;
  logoUrl?: string | null;
  eventName: string;
  leaderName: string;
  teamName?: string | null;
  ref: string;
  ticketCode: string;
  participants: number;
  token: string;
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

export async function buildTicketPdf(d: TicketPdfData): Promise<Blob> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]); // A4 portrait
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const { width, height } = page.getSize();
  const M = 48; // margin

  // Header band
  page.drawRectangle({ x: 0, y: height - 120, width, height: 120, color: NAVY });
  let hx = M;
  if (d.logoUrl) {
    try {
      const res = await fetch(d.logoUrl);
      const bytes = new Uint8Array(await res.arrayBuffer());
      const img = bytes[0] === 0x89 ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
      const s = 56 / img.height;
      page.drawImage(img, { x: M, y: height - 92, width: img.width * s, height: 56 });
      hx = M + img.width * s + 14;
    } catch {
      /* logo optional */
    }
  }
  page.drawText(d.festName.toUpperCase(), { x: hx, y: height - 66, size: 24, font: bold, color: rgb(1, 1, 1) });
  page.drawText(`${d.dates}  ·  ${d.venue}`, { x: hx, y: height - 88, size: 10, font, color: rgb(0.75, 0.8, 0.95) });

  let y = height - 160;
  page.drawText("ENTRY TICKET", { x: M, y, size: 11, font: bold, color: MUTED });
  y -= 30;
  page.drawText(d.eventName, { x: M, y, size: 26, font: bold, color: INK });
  y -= 34;

  const rows: [string, string][] = [
    [d.teamName ? "Team leader" : "Participant", d.leaderName],
    ...(d.teamName ? [["Team", d.teamName] as [string, string]] : []),
    ["Registration ID", d.ref],
    ["Ticket ID", d.ticketCode],
    ["Participants", String(d.participants)],
    ["Payment", "Verified"],
  ];
  for (const [k, v] of rows) {
    page.drawText(k.toUpperCase(), { x: M, y, size: 8, font: bold, color: MUTED });
    page.drawText(v, { x: M + 130, y, size: 12, font, color: INK });
    y -= 24;
  }

  if (d.members.length > 1) {
    y -= 6;
    page.drawText("TEAM MEMBERS", { x: M, y, size: 8, font: bold, color: MUTED });
    y -= 16;
    for (const line of wrap(d.members.join(", "), 70)) {
      page.drawText(line, { x: M, y, size: 10, font, color: INK });
      y -= 14;
    }
  }

  // QR code
  const QR = await import("qrcode");
  const dataUrl = await QR.toDataURL(d.token, { width: 480, margin: 1, errorCorrectionLevel: "M" });
  const qr = await pdf.embedPng(dataUrl);
  const qrSize = 170;
  const qrX = width - M - qrSize;
  const qrY = height - 160 - qrSize;
  page.drawRectangle({ x: qrX - 10, y: qrY - 10, width: qrSize + 20, height: qrSize + 20, borderColor: LINE, borderWidth: 1 });
  page.drawImage(qr, { x: qrX, y: qrY, width: qrSize, height: qrSize });
  page.drawText("Show at the entrance", { x: qrX + 8, y: qrY - 26, size: 9, font, color: MUTED });

  // Instructions + footer
  let fy = 220;
  if (d.instructions) {
    page.drawText("EVENT INSTRUCTIONS", { x: M, y: fy, size: 8, font: bold, color: MUTED });
    fy -= 16;
    for (const line of wrap(d.instructions, 95)) {
      page.drawText(line, { x: M, y: fy, size: 9, font, color: INK });
      fy -= 13;
    }
  }
  page.drawLine({ start: { x: M, y: 120 }, end: { x: width - M, y: 120 }, thickness: 0.5, color: LINE });
  page.drawText("Keep this ticket private — anyone with the QR could use your entry. Carry a valid college ID.", {
    x: M, y: 102, size: 9, font, color: MUTED,
  });
  page.drawText("Fees once paid are non-refundable. Decisions of the judges are final.", { x: M, y: 88, size: 9, font, color: MUTED });

  const bytes = await pdf.save();
  return new Blob([bytes as unknown as BlobPart], { type: "application/pdf" });
}
