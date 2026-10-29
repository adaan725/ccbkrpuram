// Pure fee + participant rules. Used by the server (authoritative) and the UI (preview).
export type FeeUnit = "PER_PERSON" | "PER_TEAM";

export interface FeeRule {
  fee_amount: number;
  fee_unit: FeeUnit;
  min_participants: number;
  max_participants: number;
  payment_required?: boolean;
}

export function validateParticipantCount(rule: FeeRule, count: number): string | null {
  if (!Number.isInteger(count) || count < 1) return "At least one participant is required";
  if (count < rule.min_participants)
    return `This event needs at least ${rule.min_participants} participant${rule.min_participants > 1 ? "s" : ""}`;
  if (count > rule.max_participants)
    return `This event allows at most ${rule.max_participants} participant${rule.max_participants > 1 ? "s" : ""}`;
  return null;
}

export function isFreeEvent(rule: { fee_amount?: number; payment_required?: boolean }): boolean {
  return rule.payment_required === false || (rule.fee_amount ?? 0) === 0;
}

export function calculateFee(rule: FeeRule, count: number): number {
  const err = validateParticipantCount(rule, count);
  if (err) throw new Error(err);
  if (isFreeEvent(rule)) return 0;
  return rule.fee_unit === "PER_TEAM" ? rule.fee_amount : rule.fee_amount * count;
}

export function participantLabel(rule: Pick<FeeRule, "min_participants" | "max_participants">) {
  const { min_participants: a, max_participants: b } = rule;
  if (a === b) return `${a} participant${a > 1 ? "s" : ""}`;
  if (a === 1) return `Up to ${b} participants`;
  return `${a}–${b} participants`;
}

export function feeLabel(rule: Pick<FeeRule, "fee_amount" | "fee_unit"> & { payment_required?: boolean }) {
  if (isFreeEvent(rule)) return "Free Entry";
  return `₹${rule.fee_amount.toLocaleString("en-IN")} ${rule.fee_unit === "PER_TEAM" ? "per team" : "per person"}`;
}

export function formatINR(n: number) {
  return `₹${n.toLocaleString("en-IN")}`;
}
