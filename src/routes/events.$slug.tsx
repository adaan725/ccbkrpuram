import { pageText } from "@/lib/page-content";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Copy, Loader2, Users, Info, Minus, Plus, UserRound, ScrollText, Tag, X } from "lucide-react";
import { festQuery, CATEGORY_LABEL, type FestSettings } from "@/lib/queries";
import { PublicLayout } from "@/components/site-chrome";
import { calculateFee, feeLabel, formatINR, isFreeEvent, participantLabel } from "@/lib/fees";
import { calculateDiscountedFee, validateCoupon } from "@/lib/coupons";
import { registrationSchema, utrSchema, ALLOWED_PROOF_TYPES, MAX_PROOF_BYTES, validateStudentId } from "@/lib/registration-schema";
import { RegistrationUploads } from "@/components/registration-uploads";
import { QrImage } from "@/components/qr-image";
import { createRegistration } from "@/fns/public.functions";
import { compressImage } from "@/lib/image-compression";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { getEventImage } from "@/lib/event-images";

export const Route = createFileRoute("/events/$slug")({
  loader: async ({ context, params }) => {
    const d = await context.queryClient.ensureQueryData(festQuery);
    const ev = d.events.find((e) => e.slug === params.slug);
    if (!ev) throw notFound();
    return { name: ev.name, description: ev.description };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.name} — Register | Cambridge@INARA` },
          { name: "description", content: loaderData.description },
          { property: "og:title", content: `${loaderData.name} — Cambridge@INARA` },
          { property: "og:description", content: loaderData.description },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Event unavailable — Cambridge@INARA" }, { name: "description", content: "This Cambridge@INARA event is unavailable. Browse the current fest events to register." }, { property: "og:title", content: "Event unavailable — Cambridge@INARA" }, { property: "og:description", content: "Browse current Cambridge@INARA fest events and registration options." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex" }],
  }),
  component: EventPage,
});

type Member = { name: string; usn: string; mobile: string; gender?: "MALE" | "FEMALE" };

function EventPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(festQuery);
  const ev = data.events.find((e) => e.slug === slug);
  if (!ev) throw notFound();
  return <EventRegistration ev={ev} slug={slug} settings={data.settings} />;
}

function EventRegistration({ ev, slug, settings }: { ev: Awaited<ReturnType<typeof import("@/fns/public.functions").getFestData>>["events"][number]; slug: string; settings: FestSettings }) {
  const navigate = useNavigate();
  const submit = useServerFn(createRegistration);

  const [count, setCount] = useState(ev.min_participants);
  const [f, setF] = useState({ leader_name: "", college: "", usn: "", email: "", mobile: "", team_name: "", gender: undefined as "MALE" | "FEMALE" | undefined });
  const [members, setMembers] = useState<Member[]>(Array.from({ length: ev.min_participants - 1 }, () => ({ name: "", usn: "", mobile: "" })));
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [studentId, setStudentId] = useState<File | null>(null);
  const [payment, setPayment] = useState<File | null>(null);
  const [utr, setUtr] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const setCountSafe = (n: number) => {
    const c = Math.max(ev.min_participants, Math.min(ev.max_participants, n));
    setCount(c);
    setMembers((m) => {
      const next = m.slice(0, c - 1);
      while (next.length < c - 1) next.push({ name: "", usn: "", mobile: "" });
      return next;
    });
  };
  const isFree = isFreeEvent(ev);
  const baseTotal = isFree ? 0 : calculateFee(ev, count);
  const { finalFee: total, discountAmount, appliedCoupon: couponObj } = calculateDiscountedFee(baseTotal, appliedCoupon);
  const isTeam = count > 1;
  const upiConfigured = settings.upi_id.trim() !== "" && !settings.upi_id.startsWith("[");

  const handleApplyCoupon = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setCouponError(null);
    const valid = validateCoupon(couponCode);
    if (!valid) {
      setCouponError("Invalid or expired coupon code");
      toast.error("Invalid coupon code");
      return;
    }
    setAppliedCoupon(valid.code);
    setCouponError(null);
    toast.success(`Coupon ${valid.code} applied! ${valid.discountPercent}% discount.`);
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode("");
    setCouponError(null);
    toast.info("Coupon removed");
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      event_slug: slug,
      ...f,
      team_name: isTeam ? f.team_name : "",
      members,
      agree,
      coupon_code: appliedCoupon || undefined,
    };
    const parsed = registrationSchema.safeParse(payload);
    const errs: Record<string, string> = {};
    if (!parsed.success) for (const i of parsed.error.issues) errs[i.path.join(".")] ??= i.message;
    if (isTeam && !f.team_name.trim()) errs["team_name"] = "Team name is required";
    if (ev.requires_gender && !f.gender) errs["gender"] = "Select a division";
    let compressedId = studentId;
    if (!studentId) {
      errs["uploads"] = "Student ID card photo is required";
    } else {
      compressedId = await compressImage(studentId, { maxWidth: 1600, maxHeight: 1600, quality: 0.82, mimeType: "image/jpeg" });
      const invalid = validateStudentId(new Uint8Array(await compressedId.arrayBuffer()), compressedId.size, compressedId.type);
      if (invalid) errs["uploads"] = invalid;
    }
    let compressedPayment = payment;
    if (!isFree && compressedPayment) {
      compressedPayment = await compressImage(compressedPayment, { maxWidth: 1600, maxHeight: 1600, quality: 0.85, mimeType: "image/jpeg" });
      if ((!(ALLOWED_PROOF_TYPES as readonly string[]).includes(compressedPayment.type) || compressedPayment.size > MAX_PROOF_BYTES)) {
        errs["uploads"] = "Payment screenshot must be JPG, PNG or WebP, max 5 MB";
      }
    }
    if (!isFree) {
      if (compressedPayment && !utrSchema.safeParse(utr).success) errs["uploads"] = "Enter a valid UTR with your payment screenshot";
      if (utr.trim() && !compressedPayment) errs["uploads"] = "Attach your payment screenshot with the UTR";
    }
    setErrors(errs);
    if (!parsed.success || Object.keys(errs).length) {
      toast.error("Please fix the highlighted fields");
      return;
    }
    setBusy(true);
    try {
      const res = await submit({ data: parsed.data });
      try { localStorage.setItem(`fest-reg-${res.ref}`, res.token); } catch { /* ignore */ }
      try {
        const uploadQueue = [{ file: compressedId, url: "/api/public/student-id" }];
        if (!isFree && compressedPayment) {
          uploadQueue.push({ file: compressedPayment, url: "/api/public/payment-proof" });
        }
        for (const upload of uploadQueue) {
          if (!upload.file) continue;
          const fd = new FormData(); fd.set("token", res.token); fd.set("file", upload.file);
          if (upload.url.endsWith("payment-proof")) fd.set("utr", utr.trim());
          const response = await fetch(upload.url, { method: "POST", body: fd });
          const body = await response.json() as { error?: string };
          if (!response.ok) throw new Error(body.error ?? "Upload failed");
        }
      } catch (error) { toast.error(`Registration saved. ${error instanceof Error ? error.message : "Upload failed"}. Retry on your registration page.`); }
      await navigate({ to: "/r/$token", params: { token: res.token }, search: { new: 1 } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  const field = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} value={(f[k] as string) ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>}
    </div>
  );

  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Link to="/events" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />All events</Link>
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_1.3fr]">
          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            {(ev.image_url || getEventImage(ev.slug)) && <img src={(ev.image_url || getEventImage(ev.slug))} alt={`${ev.name} event illustration`} width={512} height={512} className="aspect-[16/10] w-full rounded-lg object-cover" />}
            <span className="text-xs font-semibold uppercase tracking-widest text-coral">{CATEGORY_LABEL[ev.category]}</span>
            <h1 className="text-4xl font-bold sm:text-5xl">{ev.name}</h1>
            <p className="text-muted-foreground">{ev.description}</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Fee</p><p className="mt-1 font-semibold">{feeLabel(ev)}</p></div>
              <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Team size</p><p className="mt-1 flex items-center gap-1 font-semibold"><Users className="h-4 w-4" />{participantLabel(ev)}</p></div>
              {ev.multi_day && (
                <div className="col-span-2 rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Schedule</p><p className="mt-1 font-semibold">Runs on both days — your ticket allows one entry per day</p></div>
              )}
            </div>
            {ev.instructions && (
              <div className="flex gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm"><Info className="h-4 w-4 shrink-0 text-coral" /><p>{ev.instructions}</p></div>
            )}
            {ev.rules && (
              <div className="flex gap-3 rounded-xl border border-border bg-card p-4 text-sm">
                <ScrollText className="h-4 w-4 shrink-0 text-coral" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Rules &amp; regulations</p>
                  <p className="mt-1 whitespace-pre-line">{ev.rules}</p>
                </div>
              </div>
            )}
            {ev.coordinator_name && (
              <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 text-sm">
                <UserRound className="h-4 w-4 shrink-0 text-coral" />
                <div>
                  <p className="text-xs text-muted-foreground">Coordinator</p>
                  <p className="font-semibold">{ev.coordinator_name}</p>
                  {ev.coordinator_contact && <p className="text-muted-foreground">{ev.coordinator_contact}</p>}
                </div>
              </div>
            )}
            {ev.needs_confirmation && <p className="text-sm text-warning">Participation in this event is subject to organiser confirmation.</p>}
          </aside>

          {!ev.registration_open ? (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center">
              <h2 className="text-2xl font-bold">Registrations closed</h2>
              <p className="mt-2 text-muted-foreground">The organisers have closed registrations for this event.</p>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="space-y-6 rounded-2xl border border-border bg-card p-5 sm:p-7">
              <h2 className="text-2xl font-bold">{pageText(settings.page_content, "registration", "title", "Register")}</h2><p className="whitespace-pre-line text-sm text-muted-foreground">{pageText(settings.page_content, "registration", "intro")}</p>

              {ev.max_participants > ev.min_participants && (
                <div className="flex items-center justify-between rounded-xl bg-secondary p-3 text-secondary-foreground">
                  <span className="text-sm font-medium">Number of participants</span>
                  <div className="flex items-center gap-3">
                    <Button type="button" size="icon" variant="outline" onClick={() => setCountSafe(count - 1)} disabled={count <= ev.min_participants} aria-label="Fewer"><Minus /></Button>
                    <span className="w-6 text-center font-display text-lg font-bold">{count}</span>
                    <Button type="button" size="icon" variant="outline" onClick={() => setCountSafe(count + 1)} disabled={count >= ev.max_participants} aria-label="More"><Plus /></Button>
                  </div>
                </div>
              )}

              {isTeam && field("team_name", "Team name", { placeholder: "e.g. The Night Owls" })}

              <fieldset className="space-y-4">
                <legend className="mb-2 text-sm font-semibold text-coral">{isTeam ? "Team leader" : "Your details"}</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  {field("leader_name", "Full name", { autoComplete: "name" })}
                  {field("usn", "USN / Register number")}
                  {field("college", "College name")}
                  {field("mobile", "Mobile number", { inputMode: "tel", autoComplete: "tel" })}
                  <div className="sm:col-span-2">{field("email", "Email", { type: "email", autoComplete: "email" })}</div>
                </div>
                {ev.requires_gender && (
                  <div className="space-y-1.5">
                    <Label>Division</Label>
                    <div className="flex gap-2">
                      {(["MALE", "FEMALE"] as const).map((g) => (
                        <button type="button" key={g} onClick={() => setF({ ...f, gender: g })} className={`flex-1 rounded-lg border px-3 py-2 text-sm ${f.gender === g ? "border-primary bg-primary/10 text-coral" : "border-border"}`}>
                          {g === "MALE" ? "Men" : "Women"}
                        </button>
                      ))}
                    </div>
                    {errors["gender"] && <p className="text-xs text-destructive">{errors["gender"]}</p>}
                  </div>
                )}
              </fieldset>

              {members.map((m, i) => (
                <fieldset key={i} className="space-y-3 rounded-xl border border-border p-4">
                  <legend className="px-1 text-sm font-semibold">Teammate {i + 2}</legend>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {(["name", "usn", "mobile"] as const).map((k) => (
                      <div key={k} className="space-y-1">
                        <Label className="text-xs">{k === "name" ? "Full name" : k === "usn" ? "USN (optional)" : "Mobile (optional)"}</Label>
                        <Input value={m[k]} onChange={(e) => setMembers(members.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} aria-invalid={!!errors[`members.${i}.${k}`]} />
                        {errors[`members.${i}.${k}`] && <p className="text-xs text-destructive">{errors[`members.${i}.${k}`]}</p>}
                      </div>
                    ))}
                  </div>
                </fieldset>
              ))}

              {!isFree && (
                <div className="space-y-3 rounded-xl border border-border bg-card p-4">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="coupon" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Have a coupon code?
                    </Label>
                    {appliedCoupon && (
                      <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
                        {couponObj?.discountPercent}% OFF APPLIED
                      </span>
                    )}
                  </div>
                  {appliedCoupon ? (
                    <div className="flex items-center justify-between rounded-lg border border-success/40 bg-success/10 px-3.5 py-2.5 text-sm">
                      <div className="flex items-center gap-2">
                        <Tag className="h-4 w-4 text-success" />
                        <div>
                          <p className="font-semibold text-foreground">{appliedCoupon}</p>
                          <p className="text-xs text-muted-foreground">
                            50% discount applied · You save {formatINR(discountAmount)}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={handleRemoveCoupon}
                        className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
                      >
                        <X className="mr-1 h-3.5 w-3.5" />
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        id="coupon"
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
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleApplyCoupon()}
                        disabled={!couponCode.trim()}
                      >
                        Apply
                      </Button>
                    </div>
                  )}
                  {couponError && <p className="text-xs text-destructive">{couponError}</p>}
                </div>
              )}

              {!isFree && (
                <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wider text-coral">Pay by UPI</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Pay the exact amount{" "}
                        <b className="text-foreground">{formatINR(total)}</b>
                        {discountAmount > 0 && (
                          <span className="ml-2 text-xs text-muted-foreground line-through">
                            {formatINR(baseTotal)}
                          </span>
                        )}{" "}
                        to the official UPI ID below, then attach the screenshot and UTR.
                      </p>
                      {!upiConfigured ? (
                        <p className="mt-2 text-sm text-warning">The official UPI ID has not been published yet. Organisers will share it before you pay.</p>
                      ) : (
                        <>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <code className="break-all rounded-md bg-secondary px-3 py-2 text-sm text-secondary-foreground">{settings.upi_id}</code>
                            <Button type="button" size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(settings.upi_id); toast.success("UPI ID copied"); }}>
                              <Copy />Copy
                            </Button>
                          </div>
                          {settings.upi_payee_name && <p className="mt-1 text-xs text-muted-foreground">Payee · {settings.upi_payee_name}</p>}
                        </>
                      )}
                    </div>
                    {upiConfigured && (
                      <div className="mx-auto rounded-lg bg-tile p-2">
                        {settings.payment_qr_url ? (
                          <img src={settings.payment_qr_url} alt="UPI payment QR" width={120} height={120} className="h-[120px] w-[120px] object-contain" />
                        ) : (
                          <QrImage value={`upi://pay?pa=${encodeURIComponent(settings.upi_id)}&pn=${encodeURIComponent(settings.upi_payee_name)}&am=${total}&cu=INR`} size={120} />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <RegistrationUploads studentId={studentId} onStudentId={setStudentId} payment={payment} onPayment={setPayment} utr={utr} onUtr={setUtr} hidePayment={isFree} />
              {errors["uploads"] && <p className="text-sm text-destructive">{errors["uploads"]}</p>}
              <label className="flex items-start gap-3 text-sm">
                <Checkbox checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
                <span>
                  I agree to the <Link to="/help" className="text-coral underline">event rules</Link>
                  {isFree
                    ? " and fest code of conduct."
                    : " and understand that my registration is confirmed only after organisers verify my UPI payment. Fees are non-refundable."}
                </span>
              </label>
              {errors["agree"] && <p className="-mt-4 text-xs text-destructive">{errors["agree"]}</p>}

              <div className="sticky bottom-3 flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-card">
                <div>
                  <p className="text-xs text-muted-foreground">Total payable</p>
                  <div className="flex items-baseline gap-2">
                    {discountAmount > 0 && (
                      <span className="text-sm text-muted-foreground line-through">
                        {formatINR(baseTotal)}
                      </span>
                    )}
                    <p className="font-display text-2xl font-bold text-starlight">{isFree ? "Free Entry" : formatINR(total)}</p>
                    {discountAmount > 0 && (
                      <span className="rounded bg-success/20 px-1.5 py-0.5 text-[10px] font-bold text-success">
                        50% OFF
                      </span>
                    )}
                  </div>
                </div>
                <Button type="submit" variant="hero" size="lg" className="whitespace-normal" disabled={busy}>
                  {busy && <Loader2 className="animate-spin" />}{isFree ? "Complete registration" : payment ? "Submit registration & payment" : "Continue to payment"}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
