import { describe, expect, it } from "vitest";
import { buildTicketPdf, sanitizeForPdf } from "@/lib/ticket-pdf";

describe("ticket PDF generation and WinAnsi sanitization", () => {
  it("sanitizes Indian Rupee symbol (₹) to Rs.", () => {
    expect(sanitizeForPdf("Prize: ₹5000")).toBe("Prize: Rs. 5000");
    expect(sanitizeForPdf("Fee is ₹ 250 per team")).toBe("Fee is Rs. 250 per team");
    expect(sanitizeForPdf("Solo ₹100")).toBe("Solo Rs. 100");
  });

  it("sanitizes unsupported symbols and arrows", () => {
    expect(sanitizeForPdf("Check-in → 9:30 AM ★")).toBe("Check-in -> 9:30 AM *");
    expect(sanitizeForPdf("Winner 🏆 gets ₹1000")).toBe("Winner 🏆 gets Rs. 1000");
  });

  it("successfully generates PDF when fields contain ₹, emojis, and unicode symbols", async () => {
    const dummyQrData = new Uint8Array(21 * 21).fill(1);
    const pdfBytes = await buildTicketPdf({
      festName: "Cambridge@INARA ₹ 2026",
      dates: "May 15-16, 2026",
      venue: "Main Campus Grounds",
      eventName: "Solo Singing ₹100 🏆",
      leaderName: "N Kanishka sri ₹",
      teamName: "Melody Stars ★",
      ref: "REG-TEST-001",
      ticketCode: "TCK-88219",
      participants: 1,
      qrModules: { size: 21, data: dummyQrData },
      members: ["N Kanishka sri ₹"],
      instructions: "Prize pool: 1st ₹5000, 2nd ₹2500. Carry valid college ID. Report at gate → 9 AM 🏆",
    });

    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.length).toBeGreaterThan(100);
    // PDF magic bytes %PDF-
    const header = String.fromCharCode(...pdfBytes.slice(0, 5));
    expect(header).toBe("%PDF-");
  });
});
