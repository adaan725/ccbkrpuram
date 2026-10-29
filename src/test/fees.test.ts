import { describe, expect, it } from "vitest";
import { calculateFee, feeLabel, isFreeEvent, validateParticipantCount } from "@/lib/fees";
import { registrationSchema, sniffImageType, extractTicketToken } from "@/lib/registration-schema";

const solo = { fee_amount: 100, fee_unit: "PER_PERSON" as const, min_participants: 1, max_participants: 1 };
const groupSinging = { fee_amount: 300, fee_unit: "PER_TEAM" as const, min_participants: 2, max_participants: 8 };
const facePainting = { fee_amount: 200, fee_unit: "PER_PERSON" as const, min_participants: 2, max_participants: 2 };
const tugOfWar = { fee_amount: 200, fee_unit: "PER_PERSON" as const, min_participants: 10, max_participants: 10 };
const football = { fee_amount: 1000, fee_unit: "PER_TEAM" as const, min_participants: 9, max_participants: 15 };
const reel = { fee_amount: 200, fee_unit: "PER_PERSON" as const, min_participants: 1, max_participants: 3 };

describe("fee calculation", () => {
  it("solo singing costs ₹100 for one person", () => expect(calculateFee(solo, 1)).toBe(100));
  it("group singing is a flat ₹300 per team regardless of size", () => {
    expect(calculateFee(groupSinging, 2)).toBe(300);
    expect(calculateFee(groupSinging, 8)).toBe(300);
  });
  it("face painting charges ₹200 per person for 2 people = ₹400", () => expect(calculateFee(facePainting, 2)).toBe(400));
  it("tug of war charges ₹200 × 10 = ₹2000", () => expect(calculateFee(tugOfWar, 10)).toBe(2000));
  it("football is ₹1000 per team", () => expect(calculateFee(football, 11)).toBe(1000));
  it("reel making with 3 people = ₹600", () => expect(calculateFee(reel, 3)).toBe(600));
  it("free event with payment_required: false costs ₹0", () => {
    const freeEvent = { fee_amount: 150, fee_unit: "PER_PERSON" as const, min_participants: 1, max_participants: 1, payment_required: false };
    expect(isFreeEvent(freeEvent)).toBe(true);
    expect(calculateFee(freeEvent, 1)).toBe(0);
    expect(feeLabel(freeEvent)).toBe("Free Entry");
  });
  it("event with fee_amount 0 is free entry", () => {
    const zeroFee = { fee_amount: 0, fee_unit: "PER_PERSON" as const, min_participants: 1, max_participants: 1, payment_required: true };
    expect(isFreeEvent(zeroFee)).toBe(true);
    expect(calculateFee(zeroFee, 1)).toBe(0);
    expect(feeLabel(zeroFee)).toBe("Free Entry");
  });
});

describe("participant limits", () => {
  it("rejects group singing with 1 member", () => expect(validateParticipantCount(groupSinging, 1)).toMatch(/at least 2/));
  it("rejects group singing with 9 members", () => expect(validateParticipantCount(groupSinging, 9)).toMatch(/at most 8/));
  it("rejects reel making with 4 members", () => expect(() => calculateFee(reel, 4)).toThrow());
  it("rejects football with 8 players", () => expect(validateParticipantCount(football, 8)).not.toBeNull());
  it("accepts football with 15 players", () => expect(validateParticipantCount(football, 15)).toBeNull());
});

describe("registration validation", () => {
  const base = {
    event_slug: "solo-singing", leader_name: "Asha Rao", college: "ABC College", usn: "1AB21CS001",
    email: "asha@example.com", mobile: "9876543210", members: [], agree: true as const,
  };
  it("accepts a valid registration", () => expect(registrationSchema.safeParse(base).success).toBe(true));
  it("requires agreement to rules", () => expect(registrationSchema.safeParse({ ...base, agree: false }).success).toBe(false));
  it("rejects invalid mobile numbers", () => expect(registrationSchema.safeParse({ ...base, mobile: "12345" }).success).toBe(false));
  it("rejects invalid emails", () => expect(registrationSchema.safeParse({ ...base, email: "x" }).success).toBe(false));
});

describe("payment proof + ticket token parsing", () => {
  it("detects png magic bytes", () => expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]))).toBe("image/png"));
  it("rejects a non-image file", () => expect(sniffImageType(new TextEncoder().encode("%PDF-1.4"))).toBeNull());
  it("extracts token from a raw QR value", () => expect(extractTicketToken("A".repeat(64))).toBe("a".repeat(64)));
});
