import { describe, expect, it } from "vitest";
import { calculateDiscountedFee, normalizeCouponCode, validateCoupon } from "@/lib/coupons";
import { registrationSchema } from "@/lib/registration-schema";

describe("coupon code validation", () => {
  it("normalizes and validates 'inara50' (lowercase)", () => {
    const coupon = validateCoupon("inara50");
    expect(coupon).not.toBeNull();
    expect(coupon?.code).toBe("INARA50");
    expect(coupon?.discountPercent).toBe(50);
  });

  it("validates 'INARA50' (uppercase)", () => {
    const coupon = validateCoupon("INARA50");
    expect(coupon).not.toBeNull();
    expect(coupon?.code).toBe("INARA50");
    expect(coupon?.discountPercent).toBe(50);
  });

  it("handles mixed case and extra whitespace", () => {
    const coupon = validateCoupon("  iNaRa50  ");
    expect(coupon).not.toBeNull();
    expect(coupon?.code).toBe("INARA50");
  });

  it("rejects unknown or invalid coupons", () => {
    expect(validateCoupon("inara")).toBeNull();
    expect(validateCoupon("inara100")).toBeNull();
    expect(validateCoupon("random")).toBeNull();
    expect(validateCoupon("")).toBeNull();
    expect(validateCoupon(null)).toBeNull();
    expect(validateCoupon(undefined)).toBeNull();
  });
});

describe("fee calculation with 50% discount", () => {
  it("applies 50% discount to ₹100 event fee", () => {
    const result = calculateDiscountedFee(100, "inara50");
    expect(result.finalFee).toBe(50);
    expect(result.discountAmount).toBe(50);
    expect(result.appliedCoupon?.code).toBe("INARA50");
  });

  it("applies 50% discount to ₹200 team fee", () => {
    const result = calculateDiscountedFee(200, "INARA50");
    expect(result.finalFee).toBe(100);
    expect(result.discountAmount).toBe(100);
  });

  it("applies 50% discount to ₹300 group fee", () => {
    const result = calculateDiscountedFee(300, "inara50");
    expect(result.finalFee).toBe(150);
    expect(result.discountAmount).toBe(150);
  });

  it("applies 50% discount to odd amounts (₹150 -> ₹75)", () => {
    const result = calculateDiscountedFee(150, "inara50");
    expect(result.finalFee).toBe(75);
    expect(result.discountAmount).toBe(75);
  });

  it("leaves fee unchanged when coupon is invalid", () => {
    const result = calculateDiscountedFee(200, "INVALID");
    expect(result.finalFee).toBe(200);
    expect(result.discountAmount).toBe(0);
    expect(result.appliedCoupon).toBeNull();
  });

  it("leaves fee unchanged when coupon is omitted", () => {
    const result = calculateDiscountedFee(200);
    expect(result.finalFee).toBe(200);
    expect(result.discountAmount).toBe(0);
  });

  it("handles free events (₹0) safely", () => {
    const result = calculateDiscountedFee(0, "inara50");
    expect(result.finalFee).toBe(0);
    expect(result.discountAmount).toBe(0);
  });
});

describe("registration schema with coupon code", () => {
  const base = {
    event_slug: "solo-singing",
    leader_name: "Rahul Verma",
    college: "Cambridge Institute of Technology",
    usn: "1CD21CS001",
    email: "rahul@example.com",
    mobile: "9876543210",
    members: [],
    agree: true as const,
  };

  it("accepts registration with inara50 coupon code", () => {
    const res = registrationSchema.safeParse({ ...base, coupon_code: "inara50" });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.coupon_code).toBe("inara50");
    }
  });

  it("accepts registration without coupon code", () => {
    const res = registrationSchema.safeParse(base);
    expect(res.success).toBe(true);
  });

  it("accepts registration with empty coupon code string", () => {
    const res = registrationSchema.safeParse({ ...base, coupon_code: "" });
    expect(res.success).toBe(true);
  });
});
