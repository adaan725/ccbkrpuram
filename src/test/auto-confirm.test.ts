import { describe, expect, it } from "vitest";
import { decideAutoConfirm } from "@/lib/screening.server";

const now = new Date("2026-10-24T15:30:00Z");
const ok = {
  screeningPassed: true, paymentSuccessful: true, tamperSigns: [], authenticityScore: 0.95,
  utr: "429871635205", payeeUpi: "inara@upi", payeeName: "INARA FEST",
  officialUpi: "inara@upi", officialPayee: "INARA FEST",
  paidAt: "2026-10-24T20:40:00+05:30", registeredAt: "2026-10-24T15:00:00Z", now,
};

describe("decideAutoConfirm", () => {
  it("confirms a genuine, matching payment", () => expect(decideAutoConfirm(ok).ok).toBe(true));
  it("holds when screening failed", () => expect(decideAutoConfirm({ ...ok, screeningPassed: false }).ok).toBe(false));
  it("holds when editing signs are found", () => expect(decideAutoConfirm({ ...ok, tamperSigns: ["mismatched font"] }).ok).toBe(false));
  it("holds when authenticity score is below 0.85", () => expect(decideAutoConfirm({ ...ok, authenticityScore: 0.84 }).ok).toBe(false));
  it("holds when the transaction ID is not 12 digits", () => expect(decideAutoConfirm({ ...ok, utr: "ABC123" }).ok).toBe(false));
  it("holds when paid to a different account", () => expect(decideAutoConfirm({ ...ok, payeeUpi: "other@upi", payeeName: "Someone" }).ok).toBe(false));
  it("holds when the official UPI ID is still a placeholder", () => expect(decideAutoConfirm({ ...ok, officialUpi: "[official-upi-id@bank]" }).ok).toBe(false));
  it("holds when payment is not shown as successful", () => expect(decideAutoConfirm({ ...ok, paymentSuccessful: false }).ok).toBe(false));
  it("holds when payment date is older than the registration", () => expect(decideAutoConfirm({ ...ok, paidAt: "2026-10-20T10:00:00+05:30" }).ok).toBe(false));
});
