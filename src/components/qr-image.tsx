import { useEffect, useState } from "react";

export function QrImage({ value, size = 220, className }: { value: string; size?: number; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    import("qrcode").then((QR) =>
      QR.toDataURL(value, { width: size * 2, margin: 1, errorCorrectionLevel: "M" }).then((u) => alive && setSrc(u)),
    );
    return () => {
      alive = false;
    };
  }, [value, size]);
  return src ? (
    <img src={src} width={size} height={size} alt="QR code" className={className} />
  ) : (
    <div style={{ width: size, height: size }} className={`animate-pulse rounded-lg bg-muted ${className ?? ""}`} />
  );
}
