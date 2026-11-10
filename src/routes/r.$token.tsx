import { pageText } from "@/lib/page-content";
import { PageImage } from "@/components/page-image";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Copy, Loader2, Upload, Clock, XCircle, CheckCircle2, Printer, AlertTriangle, Bookmark, MessageCircle, ExternalLink, Download, Tag } from "lucide-react";
import { getRegistrationByToken, applyCouponToRegistration } from "@/fns/public.functions";
import { PublicLayout, FestMark } from "@/components/site-chrome";
import { StatusBadge } from "@/components/status-badge";
import { QrImage } from "@/components/qr-image";
import { formatINR } from "@/lib/fees";
import { ALLOWED_PROOF_TYPES, MAX_PROOF_BYTES, utrSchema, validateStudentId } from "@/lib/registration-schema";
import { compressImage, formatBytes } from "@/lib/image-compression";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/r/$token")({
  validateSearch: (s: Record<string, unknown>): { new?: number | undefined } => ({ new: s["new"] ? 1 : undefined }),
  head: () => ({
    meta: [
      { title: "My registration — Cambridge@INARA" }, { property: "og:title", content: "My registration — Cambridge@INARA" }, { property: "og:description", content: "Private registration, payment and ticket page." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Private registration, payment and ticket page." },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  ssr: false,
  component: Portal,
});

type Data = NonNullable<Awaited<ReturnType<typeof getRegistrationByToken>>>;

function Portal() {
  const { token } = Route.useParams();
  const { new: isNew } = Route.useSearch();
  const q = useQuery({
    queryKey: ["reg", token],
    queryFn: () => getRegistrationByToken({ data: { token } }),
    retry: false,
  });

  if (q.isLoading)
    return (
      <PublicLayout>
        <div className="grid min-h-[60vh] place-items-center"><Loader2 className="h-8 w-8 animate-spin text-coral" /></div>
      </PublicLayout>
    );
  if (q.error || !q.data)
    return (
      <PublicLayout>
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-warning" />
          <h1 className="mt-4 text-2xl font-bold">Link not valid</h1>
          <p className="mt-2 text-muted-foreground">This private link is invalid or has been replaced by a newer one. Use registration lookup to get a fresh link.</p>
          <Button asChild className="mt-6"><Link to="/lookup">Find my registration</Link></Button>
        </div>
      </PublicLayout>
    );
  const d = q.data;
  const r = d.registration;
  const ev = r.events;

  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <PageImage content={d.settings?.page_content} page="portal" />
        {pageText(d.settings?.page_content, "portal", "title") && <h1 className="text-3xl font-bold">{pageText(d.settings?.page_content, "portal", "title")}</h1>}
        <p className="whitespace-pre-line text-sm text-muted-foreground">{pageText(d.settings?.page_content, "portal", "intro")}</p>
        {isNew && (
          <div className="no-print flex gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm">
            <Bookmark className="h-5 w-5 shrink-0 text-coral" />
            <p><b>Registration saved.</b> Bookmark this page — it is your private link to pay, track status and download your ticket. Note your ID <b>{r.ref}</b>; you can recover this link with your ID, email and mobile.</p>
          </div>
        )}

        {ev?.whatsapp_group_url && (
          <section className="no-print flex flex-wrap items-center justify-between gap-4 border-y border-border py-5">
            <div><h2 className="flex items-center gap-2 text-lg font-bold"><MessageCircle className="h-5 w-5 text-primary" />{ev.name} WhatsApp group</h2></div>
            <Button asChild><a href={ev.whatsapp_group_url} target="_blank" rel="noopener noreferrer"><MessageCircle />Join WhatsApp group<ExternalLink className="h-4 w-4" /></a></Button>
          </section>
        )}
        <StudentIdForm uploaded={d.student_id_uploaded} token={token} />
        {r.status === "APPROVED" && d.ticket ? (
          <TicketView d={d} />
        ) : (
          <>
            <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Registration ID</p>
                  <p className="font-display text-2xl font-bold">{r.ref}</p>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                <Row k="Event" v={ev?.name ?? "Event"} />
                <Row k={r.team_name ? "Team leader" : "Name"} v={r.leader_name} />
                {r.team_name && <Row k="Team" v={`${r.team_name} (${r.participant_count} members)`} />}
                <Row k="College" v={r.college} />
                <Row k="Amount" v={r.amount === 0 ? "Free Entry" : formatINR(r.amount)} />
              </dl>
              {d.members.length > 0 && (
                <div className="mt-4 text-sm">
                  <p className="text-xs text-muted-foreground">Teammates</p>
                  <p className="mt-1">{d.members.map((m) => m.name).join(", ")}</p>
                </div>
              )}
            </div>

            {r.status === "PAYMENT_PENDING" && (
              r.amount === 0 ? (
                <Notice icon={Clock} tone="warning" title="Student ID awaiting organiser verification">
                  We received your registration and student ID card. Organisers are verifying your ID — your entry ticket and QR pass will appear here and be emailed to you as soon as approved.
                </Notice>
              ) : (
                <Notice icon={Clock} tone="warning" title="Payment awaiting organiser verification">
                  We received your payment proof. Organisers will verify it manually — your ticket appears here once approved. You do not need to submit again.
                  {d.submissions[0]?.screening_status === "REVIEW_REQUIRED" && (
                    <span className="mt-1 block text-xs">
                      Automatic check: {d.submissions[0].screening_reason ?? "needs a closer look"} — the organisers will review it.
                    </span>
                  )}
                </Notice>
              )
            )}
            {r.status === "PAYMENT_REJECTED" && (
              r.amount === 0 ? (
                <Notice icon={XCircle} tone="destructive" title="Student ID verification was rejected">
                  Reason: <b>{r.rejection_reason}</b>. Please re-upload a clear and valid college student ID card above.
                </Notice>
              ) : (
                <Notice icon={XCircle} tone="destructive" title="Payment proof was rejected">
                  Reason: <b>{r.rejection_reason}</b>. Please fix the issue and submit your payment proof again below.
                </Notice>
              )
            )}
            {r.amount === 0 && r.status === "PAYMENT_DUE" && (
              <Notice icon={Clock} tone="warning" title="Student ID upload required">
                Please upload a clear photo of your student ID card above to submit your registration for approval.
              </Notice>
            )}
            {r.amount > 0 && (r.status === "PAYMENT_DUE" || r.status === "PAYMENT_REJECTED") && <PaymentForm d={d} token={token} />}
            {r.status === "APPROVED" && !d.ticket && (
              <Notice icon={Clock} tone="warning" title="Ticket being prepared">Your payment is approved. Refresh in a moment.</Notice>
            )}
          </>
        )}
      </div>
    </PublicLayout>
  );
}

function StudentIdForm({ uploaded, token }: { uploaded: boolean; token: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const qc = useQueryClient();

  async function handleFileSelect(selected: File | null) {
    if (!selected) {
      setFile(null);
      return;
    }
    setCompressing(true);
    setError("");
    try {
      const compressed = await compressImage(selected, {
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 0.82,
        mimeType: "image/jpeg",
      });
      setFile(compressed);
    } catch {
      setFile(selected);
    } finally {
      setCompressing(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (!file) return setError("Choose a student ID JPG");
    let uploadFile = file;
    try {
      uploadFile = await compressImage(uploadFile, { maxWidth: 1600, maxHeight: 1600, quality: 0.82, mimeType: "image/jpeg" });
    } catch { /* proceed with file */ }
    const invalid = validateStudentId(new Uint8Array(await uploadFile.arrayBuffer()), uploadFile.size, uploadFile.type);
    if (invalid) return setError(invalid);
    setBusy(true);
    try {
      const fd = new FormData(); fd.set("token", token); fd.set("file", uploadFile);
      const response = await fetch("/api/public/student-id", { method: "POST", body: fd });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Upload failed");
      setFile(null); toast.success("Student ID uploaded");
      await qc.invalidateQueries({ queryKey: ["reg", token] });
    } catch (err) { setError(err instanceof Error ? err.message : "Upload failed"); }
    finally { setBusy(false); }
  }
  return <form onSubmit={save} className="no-print space-y-3 border-b border-border pb-5">
    <h2 className="text-xl font-bold">Student ID</h2>
    {uploaded && <p className="text-sm text-success">Student ID uploaded</p>}
    <Label htmlFor="portal-student-id" className="flex items-center justify-between">
      <span>Student ID (JPG, max 5 MB)</span>
      {compressing && <span className="flex items-center gap-1 text-xs text-coral"><Loader2 className="h-3 w-3 animate-spin" />Compressing...</span>}
    </Label>
    <Input id="portal-student-id" type="file" accept="image/jpeg,.jpg,.jpeg" disabled={compressing || busy} onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)} />
    {file && !compressing && <p className="text-xs text-success">{file.name} ({formatBytes(file.size)} - ready)</p>}
    {error && <p className="text-sm text-destructive">{error}</p>}
    <Button type="submit" disabled={busy || compressing || !file} variant="outline">{busy ? <Loader2 className="animate-spin" /> : <Upload />}{uploaded ? "Replace student ID" : "Upload student ID"}</Button>
  </form>;
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-medium">{v}</dd></div>
  );
}

function Notice({ icon: Icon, tone, title, children }: { icon: typeof Clock; tone: "warning" | "destructive"; title: string; children: React.ReactNode }) {
  const cls = tone === "warning" ? "border-warning/40 bg-warning/10 text-warning" : "border-destructive/40 bg-destructive/10 text-destructive";
  return (
    <div className={`flex gap-3 rounded-xl border p-4 ${cls}`}>
      <Icon className="h-5 w-5 shrink-0" />
      <div className="text-sm text-foreground"><p className="font-semibold">{title}</p><p className="mt-1 text-foreground/80">{children}</p></div>
    </div>
  );
}

function PaymentForm({ d, token }: { d: Data; token: string }) {
  const s = d.settings!;
  const r = d.registration;
  const qc = useQueryClient();
  const applyCoupon = useServerFn(applyCouponToRegistration);
  const [couponCode, setCouponCode] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [utr, setUtr] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const upiConfigured = !s.upi_id.startsWith("[");
  const upiLink = `upi://pay?pa=${encodeURIComponent(s.upi_id)}&pn=${encodeURIComponent(s.upi_payee_name)}&am=${r.amount}&cu=INR&tn=${encodeURIComponent(r.ref)}`;

  async function handleApplyCoupon(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!couponCode.trim()) return;
    setCouponBusy(true);
    setCouponError(null);
    try {
      const res = await applyCoupon({ data: { token, coupon_code: couponCode.trim() } });
      if (res.alreadyApplied) {
        toast.info("Coupon is already applied to this registration");
      } else {
        toast.success(`Coupon applied! New amount to pay is ₹${res.amount}`);
        await qc.invalidateQueries({ queryKey: ["reg", token] });
      }
      setCouponCode("");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Failed to apply coupon";
      setCouponError(msg);
      toast.error(msg);
    } finally {
      setCouponBusy(false);
    }
  }

  async function handleFileSelect(selected: File | null) {
    if (!selected) {
      setFile(null);
      return;
    }
    setCompressing(true);
    setErr(null);
    try {
      const compressed = await compressImage(selected, {
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 0.85,
        mimeType: "image/jpeg",
      });
      setFile(compressed);
    } catch {
      setFile(selected);
    } finally {
      setCompressing(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const u = utrSchema.safeParse(utr);
    if (!u.success) return setErr(u.error.issues[0]?.message ?? "Invalid UTR");
    if (!file) return setErr("Attach your payment screenshot");
    let uploadFile = file;
    try {
      uploadFile = await compressImage(uploadFile, { maxWidth: 1600, maxHeight: 1600, quality: 0.85, mimeType: "image/jpeg" });
    } catch { /* proceed */ }
    if (!(ALLOWED_PROOF_TYPES as readonly string[]).includes(uploadFile.type)) return setErr("Only JPG, PNG or WebP images");
    if (uploadFile.size > MAX_PROOF_BYTES) return setErr("Screenshot must be 5 MB or smaller");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("token", token);
      fd.set("utr", u.data);
      fd.set("file", uploadFile);
      const res = await fetch("/api/public/payment-proof", { method: "POST", body: fd });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error ?? "Upload failed");
      toast.success("Payment proof submitted");
      await qc.invalidateQueries({ queryKey: ["reg", token] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="text-2xl font-bold">Pay by UPI</h2>
      <p className="mt-1 text-sm text-muted-foreground">Pay the <b className="text-foreground">exact amount</b> shown. Any other amount will be rejected.</p>
      <div className="mt-5 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="mx-auto rounded-xl bg-tile p-3">
          {s.payment_qr_url ? (
            <img src={s.payment_qr_url} alt="UPI payment QR" width={200} height={200} className="h-[200px] w-[200px] object-contain" />
          ) : upiConfigured ? (
            <QrImage value={upiLink} size={200} />
          ) : (
            <div className="grid h-[200px] w-[200px] place-items-center text-center text-xs text-ink">Payment QR not configured yet</div>
          )}
        </div>
        <div className="space-y-4">
          <div>
            <p className="text-xs text-muted-foreground">Amount to pay</p>
            <p className="font-display text-4xl font-bold text-starlight">{formatINR(r.amount)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Official UPI ID · {s.upi_payee_name}</p>
            <div className="mt-1 flex items-center gap-2">
              <code className="rounded-md bg-secondary px-3 py-2 text-sm text-secondary-foreground">{s.upi_id}</code>
              <Button type="button" size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(s.upi_id); toast.success("UPI ID copied"); }}>
                <Copy />Copy
              </Button>
            </div>
          </div>
          {upiConfigured && (
            <Button asChild variant="secondary" className="sm:hidden"><a href={upiLink}>Open UPI app</a></Button>
          )}
          <p className="text-xs text-muted-foreground">Add <b>{r.ref}</b> in the payment note.</p>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-border bg-card/60 p-4">
        <div className="flex items-center justify-between">
          <Label htmlFor="token-coupon" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Tag className="h-3.5 w-3.5 text-coral" />
            Have a coupon code?
          </Label>
        </div>
        <div className="mt-2.5 flex gap-2">
          <Input
            id="token-coupon"
            placeholder="Enter coupon code (e.g. INARA50)"
            value={couponCode}
            onChange={(e) => {
              setCouponCode(e.target.value);
              if (couponError) setCouponError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleApplyCoupon();
              }
            }}
            className="uppercase"
            disabled={couponBusy}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => handleApplyCoupon()}
            disabled={!couponCode.trim() || couponBusy}
          >
            {couponBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
          </Button>
        </div>
        {couponError && <p className="mt-1.5 text-xs text-destructive">{couponError}</p>}
      </div>

      <form onSubmit={submit} className="mt-8 space-y-4 border-t border-border pt-6">
        <div className="space-y-1.5">
          <Label htmlFor="utr">UPI transaction reference / UTR number</Label>
          <Input id="utr" value={utr} onChange={(e) => setUtr(e.target.value.replace(/\s/g, ""))} placeholder="12-digit UTR from your UPI app" inputMode="text" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="file" className="flex items-center justify-between">
            <span>Payment screenshot (JPG, PNG or WebP, max 5 MB)</span>
            {compressing && <span className="flex items-center gap-1 text-xs text-coral"><Loader2 className="h-3 w-3 animate-spin" />Compressing...</span>}
          </Label>
          <label htmlFor="file" className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-border p-4 text-sm hover:border-primary">
            {compressing ? <Loader2 className="h-5 w-5 animate-spin text-coral" /> : <Upload className="h-5 w-5 text-coral" />}
            <span className="truncate">{file ? `${file.name} (${formatBytes(file.size)} - ready)` : "Tap to choose screenshot"}</span>
          </label>
          <input id="file" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={compressing || busy} onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)} />
        </div>
        {err && <p className="text-sm text-destructive">{err}</p>}
        <Button type="submit" variant="hero" size="lg" className="w-full" disabled={busy || compressing}>
          {busy && <Loader2 className="animate-spin" />}Submit payment proof
        </Button>
      </form>
    </div>
  );
}

function TicketView({ d }: { d: Data }) {
  const r = d.registration;
  const s = d.settings!;
  const t = d.ticket!;
  const { token } = Route.useParams();
  const ev = r.events as unknown as { name: string; instructions: string };
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-success"><CheckCircle2 className="h-4 w-4" />{r.amount === 0 ? "Registration confirmed. Your ticket is ready." : "Payment verified. Your ticket is ready."}</p>
        <div className="flex gap-2">
          {/* Server-generated PDF with Content-Disposition: attachment — works in
              mobile webviews where blob downloads and window.print() are no-ops. */}
          <Button asChild>
            <a href={`/api/public/ticket-pdf?token=${token}`}><Download />Download ticket</a>
          </Button>
          <Button onClick={() => window.print()} variant="outline"><Printer />Print</Button>
        </div>
      </div>
      <article className="print-ticket overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        <div className="bg-spotlight p-5 text-primary-foreground">
          <FestMark name={s.fest_name} logo={s.logo_url} />
          <p className="mt-1 text-sm opacity-80">{s.event_dates} · {s.venue}</p>
        </div>
        <div className="grid gap-6 p-6 sm:grid-cols-[1fr_auto]">
          <div className="space-y-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Event</p>
              <h2 className="text-3xl font-bold">{ev.name}</h2>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <Row k={r.team_name ? "Team leader" : "Participant"} v={r.leader_name} />
              {r.team_name && <Row k="Team" v={r.team_name} />}
              <Row k="Registration ID" v={r.ref} />
              <Row k="Ticket ID" v={t.ticket_code} />
              <Row k="Participants" v={String(r.participant_count)} />
              <Row k="Payment" v={r.amount === 0 ? "Free Entry" : "Verified"} />
            </dl>
            {d.members.length > 0 && (
              <div className="text-sm"><p className="text-xs text-muted-foreground">Team members</p><p>{[r.leader_name, ...d.members.map((m) => m.name)].join(", ")}</p></div>
            )}
            {ev.instructions && <p className="rounded-lg bg-secondary p-3 text-xs text-secondary-foreground">{ev.instructions}</p>}
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="rounded-xl bg-tile p-3"><QrImage value={t.token} size={200} /></div>
            {t.checked_in_at ? (
              <p className="text-xs font-semibold text-warning">Checked in {new Date(t.checked_in_at).toLocaleString()}</p>
            ) : (
              <p className="text-xs text-muted-foreground">Show at the entrance · single entry</p>
            )}
          </div>
        </div>
      </article>
      <p className="no-print text-xs text-muted-foreground">Keep this ticket private. Anyone with the QR could use your entry. Carry your college ID.</p>
    </div>
  );
}
