import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function RegistrationUploads({ studentId, onStudentId, payment, onPayment, utr, onUtr }: {
  studentId: File | null; onStudentId: (file: File | null) => void;
  payment: File | null; onPayment: (file: File | null) => void;
  utr: string; onUtr: (value: string) => void;
}) {
  return <fieldset className="space-y-4 border-t border-border pt-5">
    <legend className="text-sm font-semibold text-primary">Payment & student ID</legend>
    <div className="space-y-1.5"><Label htmlFor="student-id">Student ID (JPG, max 5 MB)</Label><Input id="student-id" type="file" accept="image/jpeg,.jpg,.jpeg" onChange={(e) => onStudentId(e.target.files?.[0] ?? null)} />{studentId && <p className="break-all text-xs text-muted-foreground">{studentId.name}</p>}</div>
    <div className="space-y-1.5"><Label htmlFor="payment-screenshot">Payment screenshot (JPG, PNG or WebP, max 5 MB)</Label><Input id="payment-screenshot" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onPayment(e.target.files?.[0] ?? null)} />{payment && <p className="break-all text-xs text-muted-foreground">{payment.name}</p>}</div>
    <div className="space-y-1.5"><Label htmlFor="registration-utr">UPI transaction reference / UTR</Label><Input id="registration-utr" value={utr} onChange={(e) => onUtr(e.target.value)} /></div>
  </fieldset>;
}