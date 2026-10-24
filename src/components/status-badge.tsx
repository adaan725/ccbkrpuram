import { cn } from "@/lib/utils";

const MAP: Record<string, { label: string; cls: string }> = {
  PAYMENT_DUE: { label: "Payment due", cls: "bg-secondary text-secondary-foreground" },
  PAYMENT_PENDING: { label: "Awaiting verification", cls: "bg-warning/15 text-warning border-warning/40" },
  APPROVED: { label: "Approved", cls: "bg-success/15 text-success border-success/40" },
  PAYMENT_REJECTED: { label: "Payment rejected", cls: "bg-destructive/15 text-destructive border-destructive/40" },
  CANCELLED: { label: "Cancelled", cls: "bg-muted text-muted-foreground" },
  SUBMITTED: { label: "Submitted", cls: "bg-warning/15 text-warning border-warning/40" },
  REJECTED: { label: "Rejected", cls: "bg-destructive/15 text-destructive border-destructive/40" },
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const m = MAP[status] ?? { label: status, cls: "bg-muted" };
  return (
    <span className={cn("inline-flex items-center rounded-full border border-transparent px-2.5 py-0.5 text-xs font-semibold", m.cls, className)}>
      {m.label}
    </span>
  );
}
