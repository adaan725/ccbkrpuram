// Pure coupon rules and calculations. Used by both client and server.

export interface Coupon {
  code: string;
  discountPercent: number; // e.g. 50 for 50%
  description: string;
  isActive: boolean;
}

export const ACTIVE_COUPONS: Record<string, Coupon> = {
  INARA50: {
    code: "INARA50",
    discountPercent: 50,
    description: "50% off registration fee",
    isActive: true,
  },
};

export function normalizeCouponCode(code: string | null | undefined): string {
  return (code || "").trim().toUpperCase();
}

export function validateCoupon(code: string | null | undefined): Coupon | null {
  const normalized = normalizeCouponCode(code);
  if (!normalized) return null;
  const coupon = ACTIVE_COUPONS[normalized];
  if (coupon && coupon.isActive) {
    return coupon;
  }
  return null;
}

export function calculateDiscountedFee(
  baseFee: number,
  couponCode?: string | null
): {
  finalFee: number;
  discountAmount: number;
  appliedCoupon: Coupon | null;
} {
  const coupon = validateCoupon(couponCode);
  if (!coupon || baseFee <= 0) {
    return { finalFee: Math.max(0, baseFee), discountAmount: 0, appliedCoupon: null };
  }
  const discountAmount = Math.round((baseFee * coupon.discountPercent) / 100);
  const finalFee = Math.max(0, baseFee - discountAmount);
  return { finalFee, discountAmount, appliedCoupon: coupon };
}
