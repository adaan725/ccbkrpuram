import { useState } from "react";
import { Loader2, CheckCircle2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { compressImage, formatBytes } from "@/lib/image-compression";

export function RegistrationUploads({ studentId, onStudentId, payment, onPayment, utr, onUtr, hidePayment }: {
  studentId: File | null; onStudentId: (file: File | null) => void;
  payment?: File | null; onPayment?: (file: File | null) => void;
  utr?: string; onUtr?: (value: string) => void;
  hidePayment?: boolean;
}) {
  const [compressingId, setCompressingId] = useState(false);
  const [compressingProof, setCompressingProof] = useState(false);

  const handleStudentId = async (file: File | null) => {
    if (!file) {
      onStudentId(null);
      return;
    }
    setCompressingId(true);
    try {
      const compressed = await compressImage(file, {
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 0.82,
        mimeType: "image/jpeg",
      });
      onStudentId(compressed);
    } finally {
      setCompressingId(false);
    }
  };

  const handlePayment = async (file: File | null) => {
    if (!file) {
      onPayment?.(null);
      return;
    }
    setCompressingProof(true);
    try {
      const compressed = await compressImage(file, {
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 0.85,
        mimeType: "image/jpeg",
      });
      onPayment?.(compressed);
    } finally {
      setCompressingProof(false);
    }
  };

  return <fieldset className="space-y-4 border-t border-border pt-5">
    <legend className="text-sm font-semibold text-coral">{hidePayment ? "Student ID" : "Payment & student ID"}</legend>
    <div className="space-y-1.5">
      <Label htmlFor="student-id" className="flex items-center justify-between">
        <span>
          Student ID card photo <span className="text-destructive">*</span> (JPG, max 5 MB)
        </span>
        {compressingId && <span className="flex items-center gap-1 text-xs text-coral"><Loader2 className="h-3 w-3 animate-spin" />Compressing...</span>}
      </Label>
      <Input
        id="student-id"
        type="file"
        accept="image/jpeg,.jpg,.jpeg"
        disabled={compressingId}
        onChange={(e) => handleStudentId(e.target.files?.[0] ?? null)}
      />
      <p className="text-xs text-muted-foreground">Upload a clear photo of your student ID card. Required for entry approval.</p>
      {studentId && !compressingId && (
        <p className="flex items-center gap-1 break-all text-xs text-success">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          {studentId.name} ({formatBytes(studentId.size)} - compressed)
        </p>
      )}
    </div>
    {!hidePayment && (
      <>
        <div className="space-y-1.5">
          <Label htmlFor="payment-screenshot" className="flex items-center justify-between">
            <span>Payment screenshot (JPG, PNG or WebP, max 5 MB)</span>
            {compressingProof && <span className="flex items-center gap-1 text-xs text-coral"><Loader2 className="h-3 w-3 animate-spin" />Compressing...</span>}
          </Label>
          <Input
            id="payment-screenshot"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={compressingProof}
            onChange={(e) => handlePayment(e.target.files?.[0] ?? null)}
          />
          {payment && !compressingProof && (
            <p className="flex items-center gap-1 break-all text-xs text-success">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {payment.name} ({formatBytes(payment.size)} - compressed)
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="registration-utr">UPI transaction reference / UTR</Label>
          <Input id="registration-utr" value={utr ?? ""} onChange={(e) => onUtr?.(e.target.value)} />
        </div>
      </>
    )}
  </fieldset>;
}