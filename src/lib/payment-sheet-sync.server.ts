// Server-only: mirrors payment verification state into each event's Google Sheet.
// The database remains the system of record (its unique UTR index is the real
// lock against concurrent claims); sheet writes re-check before writing and are idempotent.
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeTxnId } from "@/lib/screening.server";

export function verificationStatus(subStatus: string, screening: string | null): string {
  if (subStatus === "APPROVED") return "PAYMENT_CONFIRMED";
  if (subStatus === "REJECTED") return "REJECTED";
  return screening ?? "PENDING";
}

/** Upsert Registrations row, claim TransactionIndex (recheck first), append AuditLog. Never throws. */
export async function syncPaymentToSheet(
  sb: SupabaseClient,
  submissionId: string,
  action: string,
  reason: string,
  actor: string,
): Promise<void> {
  try {
    const { data: sub } = await sb
      .from("payment_submissions")
      .select("id, utr, amount, status, screenshot_path, ocr_txn_id, ocr_amount, duplicate_flag, screening_status, screening_reason, rejection_reason, registration_id, registrations(id, ref, leader_name, email, mobile, college, usn, participant_count, team_name, amount, created_at, event_id, events(name, slug, google_sheet_id), team_members(name, usn))")
      .eq("id", submissionId)
      .maybeSingle();
    const reg = sub?.registrations as unknown as {
      id: string; ref: string; leader_name: string; email: string; mobile?: string; college?: string; usn?: string; participant_count?: number; team_name: string | null; amount: number;
      created_at: string; event_id: string; events: { name: string; slug: string; google_sheet_id: string | null } | null;
      team_members?: { name: string; usn: string | null }[];
    } | null;
    const sheets = await import("@/lib/google-sheets.server");
    const sheetId = reg?.events?.google_sheet_id || sheets.getMasterSpreadsheetId();
    if (!sub || !reg || !sheetId) return;
    const { data: ticket } = await sb.from("tickets").select("ticket_code, status").eq("registration_id", reg.id).maybeSingle();
    const now = new Date().toISOString();
    const status = verificationStatus(sub.status, sub.screening_status);
    const reasonText = sub.status === "REJECTED" ? sub.rejection_reason ?? "" : sub.screening_reason ?? "";

    // Registrations: update the existing row for this registration, or append once.
    await sheets.ensureTab(sheetId, "Registrations");
    const regRows = await sheets.readKeyColumns(sheetId, "Registrations");
    const row = [
      reg.ref, reg.leader_name, reg.email, reg.events?.slug ?? reg.event_id, reg.team_name ?? "", reg.amount,
      sub.utr, sub.screenshot_path, sub.ocr_amount ?? "", sub.ocr_txn_id ?? "", sub.duplicate_flag ? "TRUE" : "FALSE",
      status, reasonText, ticket?.ticket_code ?? "", ticket?.status ?? "", reg.created_at, now,
    ];
    const idx = regRows.findIndex((r) => r[0] === reg.ref);
    if (idx >= 0) await sheets.updateTabRow(sheetId, "Registrations", idx + 2, row);
    else await sheets.appendToTab(sheetId, "Registrations", row);

    // TransactionIndex: re-read right before writing; never overwrite another registration's claim.
    const txn = normalizeTxnId(sub.utr);
    await sheets.ensureTab(sheetId, "TransactionIndex");
    const claims = await sheets.readKeyColumns(sheetId, "TransactionIndex");
    const existing = claims.filter((c) => c[0] === txn);
    if (!existing.some((c) => c[1] === reg.ref)) {
      const dup = existing.length > 0 || sub.duplicate_flag;
      await sheets.appendToTab(sheetId, "TransactionIndex", [txn, reg.ref, now, dup ? "DUPLICATE" : ""]);
    }

    await sheets.appendToTab(sheetId, "AuditLog", [now, reg.ref, action, reason || `${status}${reasonText ? `: ${reasonText}` : ""}`, actor, sub.id]);

    // Also update the status column in the event tab (or cleanly append if missing)
    if (reg.events?.name) {
      const sheetReg = {
        ref: reg.ref,
        leader_name: reg.leader_name,
        college: reg.college ?? "",
        usn: reg.usn ?? "",
        email: reg.email,
        mobile: reg.mobile ?? "",
        team_name: reg.team_name,
        participant_count: reg.participant_count ?? 1,
        amount: reg.amount,
        status,
        created_at: reg.created_at,
      };
      const teammates = (reg.team_members ?? []).map((m) => `${m.name}${m.usn ? ` (${m.usn})` : ""}`);
      await sheets.updateRegistrationStatus(sheetId, reg.events.name, reg.ref, status, {
        reg: sheetReg,
        teammates,
      });
    }
  } catch (err) {
    console.error("Payment sheet sync failed for submission", submissionId, err);
  }
}
