// Server-only payment screenshot screening. Import dynamically inside handler
// bodies so this module never enters the client bundle.
//
// Screening extracts details and judges authenticity. When admins enable
// auto-confirm, a submission that passes every check in decideAutoConfirm is
// approved through the atomic approve_payment RPC; anything else stays for
// manual review.

import type { SupabaseClient } from "@supabase/supabase-js";

export type ScreeningStatus = "PENDING" | "PROCESSING" | "SCREENING_PASSED" | "REVIEW_REQUIRED";

export type ScreeningInput = {
  submittedUtr: string;
  expectedAmount: number;
  ocrTxnId: string | null;
  ocrAmount: number | null;
  duplicate: boolean;
  ocrFailed: boolean;
};

/** Normalize a transaction reference for comparison: uppercase, alphanumeric only. */
export function normalizeTxnId(value: string | null | undefined): string {
  return (value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/**
 * Pure decision rule for screening. SCREENING_PASSED only when the screenshot
 * was readable, the OCR transaction ID matches the submitted one, the OCR
 * amount matches the expected fee, and the transaction ID is not duplicated.
 */
export function decideScreening(input: ScreeningInput): { status: ScreeningStatus; reason: string } {
  if (input.ocrFailed) return { status: "REVIEW_REQUIRED", reason: "Screenshot could not be read automatically" };
  const submitted = normalizeTxnId(input.submittedUtr);
  const ocr = normalizeTxnId(input.ocrTxnId);
  const problems: string[] = [];
  if (!ocr) problems.push("no transaction ID visible in screenshot");
  else if (ocr !== submitted) problems.push(`transaction ID mismatch (screenshot shows ${ocr})`);
  if (input.ocrAmount == null) problems.push("no amount visible in screenshot");
  else if (input.ocrAmount !== input.expectedAmount)
    problems.push(`amount mismatch (screenshot shows ₹${input.ocrAmount}, expected ₹${input.expectedAmount})`);
  if (input.duplicate) problems.push("this transaction ID was also submitted for another registration");
  if (problems.length) return { status: "REVIEW_REQUIRED", reason: problems.join("; ") };
  return { status: "SCREENING_PASSED", reason: "Transaction ID and amount match the screenshot" };
}

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

type OcrResult = {
  txn_id: string | null;
  amount: number | null;
  payment_successful?: boolean;
  payee_upi?: string | null;
  payee_name?: string | null;
  paid_at?: string | null;
  tamper_signs?: string[];
  authenticity_score?: number;
};

export type AuthenticityInput = {
  screeningPassed: boolean;
  paymentSuccessful: boolean;
  tamperSigns: string[];
  authenticityScore: number;
  utr: string;
  payeeUpi: string | null;
  payeeName: string | null;
  officialUpi: string;
  officialPayee: string;
  paidAt: string | null;
  registeredAt: string;
  now: Date;
};

const isPlaceholder = (v: string) => !v.trim() || /^\[.*\]$/.test(v.trim());

/**
 * Pure rule deciding whether a screened payment is legitimate enough to be
 * confirmed automatically. Anything uncertain returns ok=false (manual review).
 */
export function decideAutoConfirm(i: AuthenticityInput): { ok: boolean; reason: string } {
  const p: string[] = [];
  if (!i.screeningPassed) p.push("screening did not pass");
  if (!/^\d{12}$/.test(normalizeTxnId(i.utr))) p.push("transaction ID is not a 12-digit UPI reference");
  if (!i.paymentSuccessful) p.push("screenshot does not show a successful payment");
  if (i.tamperSigns.length) p.push(`possible editing: ${i.tamperSigns.join(", ")}`);
  if (i.authenticityScore < 0.85) p.push(`low authenticity score (${i.authenticityScore.toFixed(2)})`);
  if (!isPlaceholder(i.officialUpi)) {
    const upiOk = i.payeeUpi && i.payeeUpi.trim().toLowerCase() === i.officialUpi.trim().toLowerCase();
    const nameOk = !isPlaceholder(i.officialPayee) && i.payeeName &&
      i.payeeName.trim().toLowerCase().includes(i.officialPayee.trim().toLowerCase());
    if (!upiOk && !nameOk) p.push("payment was not made to the official UPI account");
  } else p.push("official UPI ID is not configured");
  if (!i.paidAt) p.push("no payment date visible");
  else {
    const t = Date.parse(i.paidAt);
    if (Number.isNaN(t)) p.push("payment date unreadable");
    else {
      if (t > i.now.getTime() + 10 * 60_000) p.push("payment date is in the future");
      if (t < Date.parse(i.registeredAt) - 24 * 3600_000) p.push("payment is older than the registration");
    }
  }
  return p.length ? { ok: false, reason: p.join("; ") } : { ok: true, reason: "Automatically verified: screenshot looks genuine and matches the official account, amount and transaction ID" };
}

/** Extract transaction ID and amount from a payment screenshot via the Lovable AI Gateway vision model. */
async function ocrScreenshot(bytes: Uint8Array, mime: string): Promise<OcrResult> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("AI gateway key is not configured");
  const body = {
    model: "openai/gpt-6-astra",
    stream: true,
    store: false,
    reasoning: { effort: "low", summary: "auto" },
    text: {
      format: {
        type: "json_schema",
        name: "upi_payment_extract",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            txn_id: {
              type: ["string", "null"],
              description: "The UPI transaction ID / UTR / UPI reference number visible in the screenshot, or null if none is readable",
            },
            amount: {
              type: ["number", "null"],
              description: "The paid amount in whole rupees visible in the screenshot, or null if none is readable",
            },
            payment_successful: { type: "boolean", description: "True only if the screenshot clearly shows a completed/successful payment (not pending/failed)" },
            payee_upi: { type: ["string", "null"], description: "Receiver UPI ID (VPA) shown, or null" },
            payee_name: { type: ["string", "null"], description: "Receiver name shown, or null" },
            paid_at: { type: ["string", "null"], description: "Payment date/time as ISO 8601 (assume IST +05:30 if no zone), or null" },
            tamper_signs: { type: "array", items: { type: "string" }, description: "Concrete signs of editing or fabrication: mismatched fonts, misaligned or pasted text, inconsistent app layout, cloned regions, impossible values, non-payment-app look. Empty if none." },
            authenticity_score: { type: "number", description: "0 to 1: how confident you are this is an unedited, genuine screenshot from a real UPI app (GPay, PhonePe, Paytm, BHIM, bank app)" },
          },
          required: ["txn_id", "amount", "payment_successful", "payee_upi", "payee_name", "paid_at", "tamper_signs", "authenticity_score"],
        },
      },
    },
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: "You are a fraud examiner for a college fest. This image is claimed to be a UPI payment screenshot. Extract the transaction ID (UTR / UPI Ref No, usually 12 digits), paid amount in rupees, success state, receiver UPI ID and name, and payment date/time. Then judge authenticity strictly: list any sign of editing or fabrication and give an authenticity score. Be skeptical; generated or edited images should score low. Reply only with the JSON object.",
          },
          { type: "input_image", image_url: `data:${mime};base64,${toBase64(bytes)}` },
        ],
      },
    ],
  };
  const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => "");
    throw new Error(`OCR request failed [${res.status}]: ${text.slice(0, 300)}`);
  }
  // Consume the SSE stream and accumulate the output text.
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let output = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";
    for (const evt of events) {
      const dataLine = evt.split("\n").find((l) => l.startsWith("data:"));
      if (!dataLine) continue;
      const payload = dataLine.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const parsed = JSON.parse(payload) as { type?: string; delta?: string };
        if (parsed.type === "response.output_text.delta" && typeof parsed.delta === "string") output += parsed.delta;
      } catch {
        // ignore keep-alives / partial JSON
      }
    }
  }
  if (!output.trim()) throw new Error("OCR returned no text");
  const parsed = JSON.parse(output) as OcrResult;
  return {
    ...parsed,
    txn_id: parsed.txn_id?.trim() || null,
    amount: typeof parsed.amount === "number" ? Math.round(parsed.amount) : null,
    tamper_signs: Array.isArray(parsed.tamper_signs) ? parsed.tamper_signs.slice(0, 10) : [],
    authenticity_score: typeof parsed.authenticity_score === "number" ? Math.max(0, Math.min(1, parsed.authenticity_score)) : 0,
  };
}

/**
 * Run the full screening pipeline for one payment submission:
 * OCR the screenshot, compare transaction ID and amount, check duplicates,
 * persist the result, and mirror it to the event's Google Sheet.
 * Never throws — failures are recorded as REVIEW_REQUIRED.
 */
export async function screenPaymentSubmission(sb: SupabaseClient, submissionId: string): Promise<void> {
  const { data: sub } = await sb
    .from("payment_submissions")
    .select("id, registration_id, utr, amount, screenshot_path, screening_status, created_at")
    .eq("id", submissionId)
    .maybeSingle();
  if (!sub) return;

  await sb
    .from("payment_submissions")
    .update({ screening_status: "PROCESSING" })
    .eq("id", sub.id)
    .eq("screening_status", "PENDING");

  // Duplicate check: same normalized UTR on a DIFFERENT registration.
  const { data: dupes } = await sb
    .from("payment_submissions")
    .select("id, registration_id, utr")
    .ilike("utr", sub.utr)
    .neq("registration_id", sub.registration_id)
    .limit(5);
  const duplicate = (dupes ?? []).some((d) => normalizeTxnId(d.utr) === normalizeTxnId(sub.utr));

  let ocr: OcrResult = { txn_id: null, amount: null };
  let ocrFailed = false;
  try {
    const dl = await sb.storage.from("payment-proofs").download(sub.screenshot_path);
    if (dl.error || !dl.data) throw new Error("download failed");
    const bytes = new Uint8Array(await dl.data.arrayBuffer());
    const mime = sub.screenshot_path.endsWith(".png")
      ? "image/png"
      : sub.screenshot_path.endsWith(".webp")
        ? "image/webp"
        : "image/jpeg";
    ocr = await ocrScreenshot(bytes, mime);
  } catch (err) {
    ocrFailed = true;
    console.error("Payment OCR failed for submission", sub.id, err);
  }

  const decision = decideScreening({
    submittedUtr: sub.utr,
    expectedAmount: sub.amount,
    ocrTxnId: ocr.txn_id,
    ocrAmount: ocr.amount,
    duplicate,
    ocrFailed,
  });

  await sb
    .from("payment_submissions")
    .update({
      ocr_txn_id: ocr.txn_id,
      ocr_amount: ocr.amount,
      duplicate_flag: duplicate,
      screening_status: decision.status,
      screening_reason: decision.reason,
      screened_at: new Date().toISOString(),
      authenticity_score: ocrFailed ? null : (ocr.authenticity_score ?? null),
    })
    .eq("id", sub.id);

  await sb.from("audit_logs").insert({
    action: "PAYMENT_SCREENED",
    entity: "payment_submission",
    entity_id: sub.id,
    details: { status: decision.status, reason: decision.reason, ocr_txn_id: ocr.txn_id, ocr_amount: ocr.amount, duplicate },
  });

  // Mirror to the event's Google Sheet (Registrations + TransactionIndex + AuditLog). Never throws.
  const { syncPaymentToSheet } = await import("@/lib/payment-sheet-sync.server");
  await syncPaymentToSheet(sb, sub.id, "PAYMENT_SCREENED", "", "system");

  // Automatic confirmation (when enabled by admins in Settings).
  const { data: settings } = await sb.from("fest_settings").select("auto_confirm_payments, upi_id, upi_payee_name").eq("id", 1).maybeSingle();
  if (!settings?.auto_confirm_payments || ocrFailed) return;
  const auto = decideAutoConfirm({
    screeningPassed: decision.status === "SCREENING_PASSED",
    paymentSuccessful: ocr.payment_successful === true,
    tamperSigns: ocr.tamper_signs ?? [],
    authenticityScore: ocr.authenticity_score ?? 0,
    utr: sub.utr,
    payeeUpi: ocr.payee_upi ?? null,
    payeeName: ocr.payee_name ?? null,
    officialUpi: settings.upi_id,
    officialPayee: settings.upi_payee_name,
    paidAt: ocr.paid_at ?? null,
    registeredAt: sub.created_at,
    now: new Date(),
  });
  if (!auto.ok) {
    await sb.from("payment_submissions").update({ screening_status: "REVIEW_REQUIRED", screening_reason: `Auto-verify held for review: ${auto.reason}` }).eq("id", sub.id);
    await sb.from("audit_logs").insert({ action: "AUTO_VERIFY_HELD", entity: "payment_submission", entity_id: sub.id, details: { reason: auto.reason } });
    return;
  }
  const { data: res, error } = await sb.rpc("approve_payment", { _submission_id: sub.id, _admin: null as unknown as string });
  const r = res as { ok?: boolean; ticket_code?: string; error?: string } | null;
  if (error || !r?.ok) {
    console.error("Auto-confirm failed", sub.id, error ?? r?.error);
    return;
  }
  await sb.from("payment_submissions").update({ auto_confirmed: true, screening_reason: auto.reason }).eq("id", sub.id);
  await sb.from("audit_logs").insert({ action: "PAYMENT_AUTO_CONFIRMED", entity: "payment_submission", entity_id: sub.id, details: { ticket_code: r.ticket_code, reason: auto.reason, authenticity_score: ocr.authenticity_score } });
  await syncPaymentToSheet(sb, sub.id, "PAYMENT_CONFIRMED", auto.reason, "system");

  try {
    const { sendTicketEmail } = await import("@/lib/ticket-email.server");
    await sendTicketEmail({ registrationId: sub.registration_id, sb });
  } catch (e) {
    console.warn("Failed to dispatch ticket email during auto-confirm:", e);
  }
}
