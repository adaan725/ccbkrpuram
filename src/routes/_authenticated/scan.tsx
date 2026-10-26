import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, CheckCircle2, XCircle, AlertTriangle, Clock, Loader2 } from "lucide-react";
import { StaffShell } from "@/components/staff-shell";
import { checkInTicket, recentCheckIns } from "@/fns/admin.functions";
import { festQuery } from "@/lib/queries";
import { extractTicketToken } from "@/lib/registration-schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/scan")({
  head: () => ({ meta: [{ title: "Entry scanner — Cambridge@INARA" }, { name: "description", content: "Entry scanner — Cambridge@INARA management and review." }, { property: "og:title", content: "Entry scanner — Cambridge@INARA" }, { property: "og:description", content: "Entry scanner — Cambridge@INARA management and review." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <StaffShell need={["admin", "volunteer"]}>
      <Scanner />
    </StaffShell>
  ),
});

type Result = Awaited<ReturnType<typeof checkInTicket>>;

const STYLE: Record<Result["status"], { label: string; cls: string; icon: typeof CheckCircle2 }> = {
  VALID: { label: "VALID — entry allowed", cls: "border-success bg-success/15 text-success", icon: CheckCircle2 },
  ALREADY_USED: { label: "ALREADY USED", cls: "border-destructive bg-destructive/15 text-destructive", icon: XCircle },
  PENDING: { label: "PENDING — payment not verified", cls: "border-warning bg-warning/15 text-warning", icon: Clock },
  REJECTED: { label: "REJECTED — payment rejected", cls: "border-destructive bg-destructive/15 text-destructive", icon: XCircle },
  INVALID: { label: "INVALID TICKET", cls: "border-destructive bg-destructive/15 text-destructive", icon: XCircle },
  WRONG_EVENT: { label: "WRONG EVENT", cls: "border-warning bg-warning/15 text-warning", icon: AlertTriangle },
};

function Scanner() {
  const check = useServerFn(checkInTicket);
  const recentFn = useServerFn(recentCheckIns);
  const fest = useQuery(festQuery);
  const recent = useQuery({ queryKey: ["recent-checkins"], queryFn: () => recentFn() });
  const [eventId, setEventId] = useState<string>("");
  const [manual, setManual] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [tick, setTick] = useState(false);
  const [busy, setBusy] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [camErr, setCamErr] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const lockRef = useRef(false);
  const lastRef = useRef({ text: "", at: 0 });
  const [starting, setStarting] = useState(false);
  const eventRef = useRef(eventId);
  eventRef.current = eventId;

  const validate = useCallback(
    async (raw: string) => {
      if (lockRef.current) return;
      const now = Date.now();
      if (lastRef.current.text === raw && now - lastRef.current.at < 6000) return;
      lastRef.current = { text: raw, at: now };
      lockRef.current = true;
      setBusy(true);
      try {
        const r = await check({ data: { token: extractTicketToken(raw), eventId: eventRef.current || null } });
        setResult(r);
        setManual("");
        if (navigator.vibrate) navigator.vibrate(r.status === "VALID" ? 80 : [80, 60, 80]);
        recent.refetch();
      } catch (e) {
        setResult({ status: "INVALID", name: e instanceof Error ? e.message : "Validation failed" });
      } finally {
        setBusy(false);
        setTimeout(() => (lockRef.current = false), 2000);
      }
    },
    [check, recent],
  );

  async function startCam() {
    setCamErr(null);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCamErr("Camera needs a secure (https) page. Open the site directly in your phone browser, or use 'Scan from photo' / manual entry.");
      return;
    }
    setStarting(true);
    setCamOn(true); // show the viewfinder box first so the scanner can measure it
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    try {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
      const s = new Html5Qrcode("qr-reader", { formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE], verbose: false });
      scannerRef.current = s;
      await s.start(
        { facingMode: "environment" },
        { fps: 12, qrbox: (w: number, h: number) => { const m = Math.floor(Math.min(w, h) * 0.75); return { width: m, height: m }; } },
        (text) => validate(text),
        () => {},
      );
    } catch (e) {
      scannerRef.current = null;
      setCamOn(false);
      const msg = e instanceof Error ? e.name + " " + e.message : String(e);
      setCamErr(/Permission|NotAllowed/i.test(msg)
        ? "Camera permission denied. Allow camera access for this site in your browser settings (or open the site in a new tab), then try again."
        : /NotFound|no camera|Requested device/i.test(msg)
          ? "No camera found on this device. Use 'Scan from photo' or manual entry."
          : "Could not start camera. Close other apps using the camera, or use 'Scan from photo' / manual entry.");
    } finally {
      setStarting(false);
    }
  }
  async function scanPhoto(file: File) {
    setCamErr(null);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const s = new Html5Qrcode("qr-file", false);
      const text = await s.scanFile(file, false);
      s.clear();
      lastRef.current = { text: "", at: 0 };
      await validate(text);
    } catch {
      setCamErr("No QR code found in that photo. Try a clearer, closer picture.");
    }
  }
  async function stopCam() {
    const sc = scannerRef.current;
    scannerRef.current = null;
    try { await sc?.stop(); } catch { /* not running */ }
    try { sc?.clear(); } catch { /* ignore */ }
    setCamOn(false);
  }
  useEffect(() => () => {
    const s = scannerRef.current;
    scannerRef.current = null;
    if (!s) return;
    try {
      const p = s.stop();
      void p?.catch?.(() => {});
    } catch {
      /* scanner was never started or already stopped */
    }
  }, []);

  useEffect(() => {
    if (result?.status !== "VALID") {
      setTick(false);
      return;
    }
    setTick(true);
    const t = setTimeout(() => setTick(false), 2800);
    return () => clearTimeout(t);
  }, [result]);

  const st = result ? STYLE[result.status] : null;
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="text-3xl font-bold">Entry scanner</h1>
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">Entry point (optional event-specific validation)</label>
        <select className="h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={eventId} onChange={(e) => setEventId(e.target.value)}>
          <option value="">Main gate — any event</option>
          {fest.data?.events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div id="qr-reader" className={cn("w-full", !camOn && "hidden")} style={{ minHeight: camOn ? 280 : 0 }} />
        <div id="qr-file" className="hidden" />
        {!camOn && <div className="grid h-56 place-items-center text-sm text-muted-foreground"><Camera className="h-10 w-10" /></div>}
        <div className="p-3">
          {camOn ? <Button variant="outline" className="w-full" onClick={stopCam}><CameraOff />Stop camera</Button> : <Button variant="hero" className="w-full" onClick={startCam}>{starting ? <Loader2 className="animate-spin" /> : <Camera />}Start camera</Button>}
          <label className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-input px-3 py-2 text-sm hover:bg-muted">
            Scan from photo
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) scanPhoto(f); }} />
          </label>
          {camErr && <p className="mt-2 text-sm text-destructive">{camErr}</p>}
        </div>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); if (manual.trim()) validate(manual); }} className="flex gap-2">
        <Input placeholder="Manual ticket ID (TKT-…)" value={manual} onChange={(e) => setManual(e.target.value)} />
        <Button type="submit" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : "Check"}</Button>
      </form>

      {tick && (
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center" aria-hidden="true">
          <div className="flex flex-col items-center">
            <div className="tick-pop grid h-32 w-32 place-items-center rounded-full border-4 border-success bg-success/20 shadow-card backdrop-blur-sm">
              <svg viewBox="0 0 52 52" className="h-20 w-20 text-success">
                <path d="M14 27l8 8 16-16" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" className="tick-draw" />
              </svg>
            </div>
            <p className="tick-label mt-4 font-display text-2xl font-bold text-success">Ticket verified</p>
          </div>
        </div>
      )}

      {result && st && (
        <div className={cn("animate-rise rounded-2xl border-2 p-5", st.cls)} role="status" aria-live="assertive">
          <p className="flex items-center gap-2 font-display text-2xl font-bold"><st.icon className="h-7 w-7" />{st.label}</p>
          {result.event && (
            <dl className="mt-4 grid grid-cols-2 gap-2 text-sm text-foreground">
              <div><dt className="text-xs text-muted-foreground">Name</dt><dd className="font-semibold">{result.name}</dd></div>
              {result.team_name && <div><dt className="text-xs text-muted-foreground">Team</dt><dd className="font-semibold">{result.team_name} ({result.participants})</dd></div>}
              <div><dt className="text-xs text-muted-foreground">Event</dt><dd>{result.event}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Registration</dt><dd className="font-mono text-xs">{result.ref}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Ticket</dt><dd className="font-mono text-xs">{result.ticket_code}</dd></div>
              {result.checked_in_at && <div><dt className="text-xs text-muted-foreground">Checked in</dt><dd>{new Date(result.checked_in_at).toLocaleTimeString()}</dd></div>}
            </dl>
          )}
          {!result.event && result.name && <p className="mt-2 text-sm text-foreground">{result.name}</p>}
        </div>
      )}

      <section>
        <h2 className="text-sm font-semibold text-muted-foreground">Recent check-ins</h2>
        <ul className="mt-2 divide-y divide-border rounded-xl border border-border text-sm">
          {(recent.data ?? []).map((c, i) => {
            const t = c.tickets as unknown as { ticket_code: string; registrations: { leader_name: string; team_name: string | null; events: { name: string } } };
            return (
              <li key={i} className="flex justify-between px-3 py-2">
                <span>{t.registrations.team_name ?? t.registrations.leader_name} <span className="text-xs text-muted-foreground">· {t.registrations.events.name}</span></span>
                <span className="text-xs text-muted-foreground">{new Date(c.checked_in_at).toLocaleTimeString()}</span>
              </li>
            );
          })}
          {recent.data?.length === 0 && <li className="px-3 py-4 text-center text-muted-foreground">No check-ins yet.</li>}
        </ul>
      </section>
    </div>
  );
}
