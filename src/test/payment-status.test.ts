import { describe, expect, it } from "vitest";
import { verificationStatus } from "@/lib/payment-sheet-sync.server";

describe("verification status", () => {
  it("screening pass alone is never PAYMENT_CONFIRMED", () => {
    expect(verificationStatus("SUBMITTED", "SCREENING_PASSED")).toBe("SCREENING_PASSED");
  });
  it("admin approval maps to PAYMENT_CONFIRMED", () => {
    expect(verificationStatus("APPROVED", "SCREENING_PASSED")).toBe("PAYMENT_CONFIRMED");
  });
  it("rejection maps to REJECTED", () => {
    expect(verificationStatus("REJECTED", "REVIEW_REQUIRED")).toBe("REJECTED");
  });
});
