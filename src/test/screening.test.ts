import { describe, expect, it } from "vitest";
import { decideScreening, normalizeTxnId } from "@/lib/screening.server";

const base = {
  submittedUtr: "123456789012",
  expectedAmount: 300,
  ocrTxnId: "123456789012",
  ocrAmount: 300,
  duplicate: false,
  ocrFailed: false,
};

describe("normalizeTxnId", () => {
  it("uppercases and strips non-alphanumerics", () => {
    expect(normalizeTxnId(" utr-1234 ab ")).toBe("UTR1234AB");
    expect(normalizeTxnId(null)).toBe("");
  });
});

describe("decideScreening", () => {
  it("passes only when txn ID and amount match and nothing is flagged", () => {
    expect(decideScreening(base).status).toBe("SCREENING_PASSED");
  });

  it("requires review when the OCR transaction ID differs from the submitted one", () => {
    const r = decideScreening({ ...base, ocrTxnId: "999999999999" });
    expect(r.status).toBe("REVIEW_REQUIRED");
    expect(r.reason).toContain("transaction ID mismatch");
  });

  it("requires review when the OCR amount differs from the expected fee", () => {
    const r = decideScreening({ ...base, ocrAmount: 200 });
    expect(r.status).toBe("REVIEW_REQUIRED");
    expect(r.reason).toContain("amount mismatch");
  });

  it("requires review when the transaction ID is duplicated across registrations", () => {
    const r = decideScreening({ ...base, duplicate: true });
    expect(r.status).toBe("REVIEW_REQUIRED");
    expect(r.reason).toContain("another registration");
  });

  it("requires review when the screenshot is unreadable or OCR fails", () => {
    expect(decideScreening({ ...base, ocrFailed: true }).status).toBe("REVIEW_REQUIRED");
    expect(decideScreening({ ...base, ocrTxnId: null }).status).toBe("REVIEW_REQUIRED");
    expect(decideScreening({ ...base, ocrAmount: null }).status).toBe("REVIEW_REQUIRED");
  });

  it("never passes on OCR success alone when any check fails", () => {
    const r = decideScreening({ ...base, ocrAmount: 300, duplicate: true, ocrTxnId: "123456789012" });
    expect(r.status).not.toBe("SCREENING_PASSED");
  });
});
