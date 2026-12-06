import { normalizeStaffId, isValidStaffId, staffEmail } from "@/lib/staff-id";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import { whatsappInviteSchema } from "@/lib/event-whatsapp";
import { eventCreateSchema, eventEditSchema } from "@/lib/event-editor";
import { pageSaveSchema } from "@/lib/page-content";
import { committeePhotoType } from "@/lib/committee";

type Role = "admin" | "volunteer";

export const getEventWhatsappGroups = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data, error } = await sb.from("events").select("id, name, whatsapp_group_url").order("sort_order");
    if (error) throw new Error("Could not load WhatsApp groups");
    return data ?? [];
  });

export const updateEventWhatsappGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string; url: string }) => z.object({ id: z.string().uuid(), url: whatsappInviteSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data: event, error } = await sb.from("events")
      .update({ whatsapp_group_url: data.url || null, updated_at: new Date().toISOString() })
      .eq("id", data.id).select("id").maybeSingle();
    if (error || !event) throw new Error("Could not save WhatsApp group");
    await sb.from("audit_logs").insert({ actor: context.userId, action: "WHATSAPP_GROUP_UPDATED", entity: "event", entity_id: data.id });
    return { ok: true };
  });

export const deleteRegistration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { ref: string }) => z.object({ ref: z.string().min(3).max(40) }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data: reg } = await sb.from("registrations").select("id, ref, leader_name, event_id, student_id_path").eq("ref", data.ref).maybeSingle();
    if (!reg) throw new Error("Registration not found");
    const { data: tickets } = await sb.from("tickets").select("id").eq("registration_id", reg.id);
    const ticketIds = (tickets ?? []).map((t) => t.id);
    if (ticketIds.length) {
      const { error } = await sb.from("check_ins").delete().in("ticket_id", ticketIds);
      if (error) throw new Error("Could not delete check-ins");
    }
    const { data: subs } = await sb.from("payment_submissions").select("screenshot_path").eq("registration_id", reg.id);
    for (const table of ["tickets", "payment_submissions", "team_members"] as const) {
      const { error } = await sb.from(table).delete().eq("registration_id", reg.id);
      if (error) throw new Error(`Could not delete ${table.replace("_", " ")}`);
    }
    const { error } = await sb.from("registrations").delete().eq("id", reg.id);
    if (error) throw new Error("Could not delete registration");
    const proofs = (subs ?? []).map((s) => s.screenshot_path).filter(Boolean);
    if (proofs.length) await sb.storage.from("payment-proofs").remove(proofs);
    if (reg.student_id_path) await sb.storage.from("student-ids").remove([reg.student_id_path]);
    await sb.from("audit_logs").insert({ actor: context.userId, action: "REGISTRATION_DELETED", entity: "registration", entity_id: reg.ref, details: { name: reg.leader_name, event_id: reg.event_id } });
    return { ok: true };
  });

export async function requireRole(supabase: SupabaseClient, userId: string, roles: Role[]) {
  for (const r of roles) {
    const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: r });
    if (data) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      return supabaseAdmin;
    }
  }
  throw new Error("Forbidden: you do not have permission for this action");
}

export const getMyRoles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    return { roles: (data ?? []).map((r) => r.role as Role), email: (context.claims as { email?: string }).email ?? "" };
  });

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const [regs, events, tickets, checkins, approvedSubs] = await Promise.all([
      sb.from("registrations").select("status, event_id"),
      sb.from("events").select("id, name, category").order("sort_order"),
      sb.from("tickets").select("id", { count: "exact", head: true }),
      sb.from("check_ins").select("id", { count: "exact", head: true }),
      sb.from("payment_submissions").select("amount").eq("status", "APPROVED"),
    ]);
    const rows = regs.data ?? [];
    const by = (s: string) => rows.filter((r) => r.status === s).length;
    return {
      total: rows.length,
      pending: by("PAYMENT_PENDING"),
      approved: by("APPROVED"),
      rejected: by("PAYMENT_REJECTED"),
      awaitingPayment: by("PAYMENT_DUE"),
      collection: (approvedSubs.data ?? []).reduce((a, b) => a + b.amount, 0),
      tickets: tickets.count ?? 0,
      checkedIn: checkins.count ?? 0,
      byEvent: (events.data ?? []).map((e) => ({
        name: e.name,
        category: e.category,
        count: rows.filter((r) => r.event_id === e.id).length,
        approved: rows.filter((r) => r.event_id === e.id && r.status === "APPROVED").length,
      })),
    };
  });

export const listPayments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { status: "SUBMITTED" | "APPROVED" | "REJECTED" }) =>
    z.object({ status: z.enum(["SUBMITTED", "APPROVED", "REJECTED"]) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data: rows, error } = await sb
      .from("payment_submissions")
      .select("id, registration_id, utr, amount, status, created_at, reviewed_at, rejection_reason, screenshot_path, ocr_txn_id, ocr_amount, screening_status, screening_reason, duplicate_flag, screened_at, auto_confirmed, authenticity_score, registrations(id, ref, leader_name, team_name, college, usn, email, mobile, amount, participant_count, student_id_path, events(name))")
      .eq("status", data.status)
      .order("created_at", { ascending: data.status === "SUBMITTED" })
      .limit(200);
    if (error) throw new Error("Could not load payments");
    const paymentPaths = (rows ?? []).filter((r) => r.amount > 0).map((r) => r.screenshot_path);
    const freeIdPaths = (rows ?? []).filter((r) => r.amount === 0).map((r) => r.screenshot_path);
    const allStudentIdPaths = Array.from(new Set([
      ...freeIdPaths,
      ...(rows ?? []).map((r) => (r.registrations as any)?.student_id_path).filter((p): p is string => Boolean(p)),
    ]));

    const [signedProofs, signedStudentIds] = await Promise.all([
      paymentPaths.length ? sb.storage.from("payment-proofs").createSignedUrls(paymentPaths, 300) : { data: [] },
      allStudentIdPaths.length ? sb.storage.from("student-ids").createSignedUrls(allStudentIdPaths, 300) : { data: [] },
    ]);
    const proofMap = new Map((signedProofs.data ?? []).map((s) => [s.path, s.signedUrl]));
    const idMap = new Map((signedStudentIds.data ?? []).map((s) => [s.path, s.signedUrl]));

    return (rows ?? []).map(({ screenshot_path, ...r }) => {
      const reg = r.registrations as any;
      const isFree = r.amount === 0;
      const screenshot_url = isFree ? (idMap.get(screenshot_path) ?? null) : (proofMap.get(screenshot_path) ?? null);
      const student_id_url = reg?.student_id_path ? (idMap.get(reg.student_id_path) ?? null) : null;
      return {
        ...r,
        screenshot_url,
        student_id_url,
      };
    });
  });

/**
 * Record independent payment confirmation. Requires the admin to attest they
 * checked the receiving bank/UPI account; screening results alone never suffice.
 */
export const approvePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { id: string; bankChecked: boolean; note: string }) =>
    z
      .object({
        id: z.string().uuid(),
        bankChecked: z.literal(true, { errorMap: () => ({ message: "Confirm you checked the receiving account or student ID" }) }),
        note: z.string().trim().min(3, "Add a note, e.g. where you verified the credit or student ID").max(300),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data: res, error } = await sb.rpc("approve_payment", { _submission_id: data.id, _admin: context.userId });
    if (error) throw new Error("Approval failed");
    const r = res as { ok: boolean; error?: string; ticket_code?: string };
    if (!r.ok) throw new Error(r.error);
    await sb.from("audit_logs").insert({
      actor: context.userId,
      action: "PAYMENT_CONFIRMED",
      entity: "payment_submission",
      entity_id: data.id,
      details: { bank_checked: true, note: data.note, ticket_code: r.ticket_code },
    });
    const { syncPaymentToSheet } = await import("@/lib/payment-sheet-sync.server");
    await syncPaymentToSheet(sb, data.id, "PAYMENT_CONFIRMED", data.note, context.userId);

    // Automatically send official ticket email with PDF attached
    try {
      const { data: sub } = await sb.from("payment_submissions").select("registration_id").eq("id", data.id).single();
      if (sub?.registration_id) {
        const { sendTicketEmail } = await import("@/lib/ticket-email.server");
        await sendTicketEmail({ registrationId: sub.registration_id, sb });
      }
    } catch (e) {
      console.warn("Failed to dispatch ticket email automatically:", e);
    }

    return r;
  });

/** Reject a payment, or request corrected details (student can resubmit either way). */
export const rejectPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { id: string; reason: string; kind?: "REJECT" | "CORRECTION" }) =>
    z
      .object({
        id: z.string().uuid(),
        reason: z.string().trim().min(3, "Give a reason").max(280),
        kind: z.enum(["REJECT", "CORRECTION"]).default("REJECT"),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const reason = data.kind === "CORRECTION" ? `Correction requested: ${data.reason}` : data.reason;
    const { data: res, error } = await sb.rpc("reject_payment", {
      _submission_id: data.id,
      _admin: context.userId,
      _reason: reason,
    });
    if (error) throw new Error("Rejection failed");
    const r = res as { ok: boolean; error?: string };
    if (!r.ok) throw new Error(r.error);
    const action = data.kind === "CORRECTION" ? "CORRECTION_REQUESTED" : "PAYMENT_REJECTED";
    if (data.kind === "CORRECTION") {
      await sb.from("audit_logs").insert({ actor: context.userId, action, entity: "payment_submission", entity_id: data.id, details: { reason } });
    }
    const { syncPaymentToSheet } = await import("@/lib/payment-sheet-sync.server");
    await syncPaymentToSheet(sb, data.id, action, reason, context.userId);

    // Automatically send rejection/fix email to student
    try {
      const { data: sub } = await sb.from("payment_submissions").select("registration_id").eq("id", data.id).single();
      if (sub?.registration_id) {
        const { sendPaymentRejectionEmail } = await import("@/lib/ticket-email.server");
        await sendPaymentRejectionEmail({
          registrationId: sub.registration_id,
          reason: data.reason,
          kind: data.kind,
          sb,
        });
      }
    } catch (e) {
      console.warn("Failed to dispatch payment rejection email:", e);
    }

    return r;
  });

/** Re-run automated OCR screening on one payment submission (admin only). */
export const retryScreening = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { id: string }) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    await sb
      .from("payment_submissions")
      .update({ screening_status: "PENDING", screened_at: null })
      .eq("id", data.id)
      .eq("status", "SUBMITTED");
    const { screenPaymentSubmission } = await import("@/lib/screening.server");
    await screenPaymentSubmission(sb, data.id);
    await sb.from("audit_logs").insert({
      actor: context.userId,
      action: "SCREENING_RETRIED",
      entity: "payment_submission",
      entity_id: data.id,
    });
    const { data: row } = await sb
      .from("payment_submissions")
      .select("screening_status, screening_reason, ocr_txn_id, ocr_amount, duplicate_flag")
      .eq("id", data.id)
      .single();
    return row;
  });

export const listRegistrations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const rows = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await sb.from("registrations")
        .select("id, event_id, ref, leader_name, college, usn, email, mobile, team_name, participant_count, amount, status, created_at, student_id_path, events(name), team_members(name, usn)")
        .order("created_at", { ascending: false }).order("id").range(offset, offset + 999);
      if (error) throw new Error("Could not load registrations");
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    return rows.map(({ student_id_path, ...row }) => ({ ...row, student_id_uploaded: Boolean(student_id_path) }));
  });

export const getStudentId = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { ref: string }) => z.object({ ref: z.string().max(30) }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data: reg } = await sb.from("registrations").select("student_id_path").eq("ref", data.ref).maybeSingle();
    if (!reg?.student_id_path) throw new Error("No student ID uploaded");
    const { data: signed, error } = await sb.storage.from("student-ids").createSignedUrl(reg.student_id_path, 300);
    if (error || !signed) throw new Error("Could not open student ID");
    return signed.signedUrl;
  });

// Builds the event registration workbook on the server and returns a short-lived
// signed download URL (Content-Disposition: attachment). Blob downloads are
// silently dropped inside mobile webviews, so the browser only navigates here.
export const createSheetDownload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { all: boolean; eventId: string; search?: string }) => z.object({
    all: z.boolean(),
    eventId: z.union([z.literal("ALL"), z.string().uuid()]),
    search: z.string().max(100).optional(),
  }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { buildEventWorkbook } = await import("@/lib/event-sheets");
    const { write } = await import("xlsx");
    const { data: events, error: evErr } = await sb.from("events").select("id, name").order("sort_order");
    if (evErr || !events) throw new Error("Could not load events");
    const rows = [];
    for (let offset = 0; ; offset += 1000) {
      const { data: page, error } = await sb.from("registrations")
        .select("event_id, ref, leader_name, college, usn, email, mobile, team_name, participant_count, amount, status, created_at, team_members(name, usn)")
        .order("created_at", { ascending: false }).order("id").range(offset, offset + 999);
      if (error) throw new Error("Could not load registrations");
      rows.push(...(page ?? []));
      if (!page || page.length < 1000) break;
    }
    const text = (data.search ?? "").toLowerCase();
    const filtered = data.all ? rows : rows.filter((r) => (data.eventId === "ALL" || r.event_id === data.eventId) && (!text || [r.ref, r.leader_name, r.usn, r.email, r.team_name ?? ""].join(" ").toLowerCase().includes(text)));
    const selected = data.all ? events : events.filter((e) => data.eventId === "ALL" || e.id === data.eventId);
    const bytes = write(buildEventWorkbook(selected, filtered), { type: "array", bookType: "xlsx" }) as ArrayBuffer;

    const folder = context.userId;
    const { data: old } = await sb.storage.from("admin-exports").list(folder);
    if (old?.length) await sb.storage.from("admin-exports").remove(old.map((f) => `${folder}/${f.name}`));
    const path = `${folder}/${Date.now()}.xlsx`;
    const { error: upErr } = await sb.storage.from("admin-exports").upload(path, new Uint8Array(bytes), {
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      upsert: true,
    });
    if (upErr) throw new Error("Could not prepare the sheet");
    const single = !data.all && data.eventId !== "ALL" ? selected[0]?.name : null;
    const filename = data.all ? "INARA-all-event-sheets.xlsx" : single ? `INARA-${single.replace(/[^a-z0-9]+/gi, "-")}-sheet.xlsx` : "INARA-event-registration-sheet.xlsx";
    const { data: signed, error } = await sb.storage.from("admin-exports").createSignedUrl(path, 120, { download: filename });
    if (error || !signed) throw new Error("Could not prepare the sheet");
    await sb.from("audit_logs").insert({ actor: context.userId, action: "SHEET_EXPORTED", entity: "event", entity_id: data.all ? "ALL" : data.eventId });
    return { url: signed.signedUrl };
  });

export const getAdminEvents = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const sb = await requireRole(context.supabase, context.userId, ["admin"]);
  const { data, error } = await sb.from("events").select("*").order("sort_order");
  if (error) throw new Error("Could not load events");
  return data ?? [];
});

export const createEvent = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => eventCreateSchema.parse(i)).handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data: last } = await sb.from("events").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { data: event, error } = await sb.from("events").insert({ ...data, is_team: data.max_participants > 1, sort_order: (last?.sort_order ?? 0) + 1 }).select("id").single();
    if (error || !event) throw new Error(error?.code === "23505" ? "That event address already exists. Choose another." : "Could not add event");
    await sb.from("audit_logs").insert({ actor: context.userId, action: "EVENT_CREATED", entity: "event", entity_id: event.id });
    return event;
  });

export const removeEvent = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), restore: z.boolean().default(false) }).parse(i)).handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { error } = await sb.from("events").update({ removed_at: data.restore ? null : new Date().toISOString(), registration_open: false }).eq("id", data.id);
    if (error) throw new Error("Could not update event");
    await sb.from("audit_logs").insert({ actor: context.userId, action: data.restore ? "EVENT_RESTORED" : "EVENT_REMOVED", entity: "event", entity_id: data.id });
    return { ok: true };
  });

export const updateEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => eventEditSchema.parse(i))
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { id, ...rest } = data;
    const { error } = await sb
      .from("events")
      .update({ ...rest, is_team: rest.max_participants > 1, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw new Error("Could not save event");
    await sb.from("audit_logs").insert({ actor: context.userId, action: "EVENT_UPDATED", entity: "event", entity_id: id, details: rest });
    return { ok: true };
  });

export const getAdminPages = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const sb = await requireRole(context.supabase, context.userId, ["admin"]);
  const { data, error } = await sb.from("fest_settings").select("page_content").eq("id", 1).single();
  if (error) throw new Error("Could not load page content");
  return data.page_content;
});
export const saveAdminPage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => pageSaveSchema.parse(i)).handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { error } = await sb.rpc("save_page_content", { _page: data.page, _fields: data.fields });
    if (error) throw new Error("Could not save page");
    await sb.from("audit_logs").insert({ actor: context.userId, action: "PAGE_UPDATED", entity: "page", entity_id: data.page });
    return { ok: true };
  });
export const uploadSiteImage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: FormData) => i).handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const file = data.get("image");
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024) throw new Error("Choose a JPG or PNG smaller than 5 MB");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentType = committeePhotoType(bytes);
    const path = `pages/${crypto.randomUUID()}`;
    const { error } = await sb.storage.from("site-images").upload(path, bytes, { contentType });
    if (error) throw new Error("Could not upload image");
    return { value: `site-image:${path}` };
  });

const settingsSchema = z.object({
  fest_name: z.string().trim().min(1).max(80),
  tagline: z.string().trim().max(160),
  college_name: z.string().trim().max(160),
  logo_url: z.string().trim().max(500).refine((v) => v === "" || /^(https?:\/\/|\/)/.test(v), "Must be a web link or site path").nullable().or(z.literal("").transform(() => null)),
  event_dates: z.string().trim().max(120),
  venue: z.string().trim().max(200),
  upi_id: z.string().trim().max(100),
  upi_payee_name: z.string().trim().max(100),
  payment_qr_url: z.string().trim().max(500).refine((v) => v === "" || /^(https?:\/\/|\/)/.test(v), "Must be a web link or site path").nullable().or(z.literal("").transform(() => null)),
  home_qr_url: z.string().trim().max(500).refine((v) => v === "" || /^(https?:\/\/|\/)/.test(v), "Must be a web link or site path").nullable().or(z.literal("").transform(() => null)),
  home_qr_caption: z.string().trim().max(200),
  contact_email: z.string().trim().max(200),
  contact_phone: z.string().trim().max(100),
  organizer: z.string().trim().max(200),
  rules: z.string().trim().max(4000),
  auto_confirm_payments: z.boolean().default(true),
});

export const updateSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: z.input<typeof settingsSchema>) => settingsSchema.parse(i))
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { error } = await sb.from("fest_settings").update({ ...data, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) throw new Error("Could not save settings");
    await sb.from("audit_logs").insert({ actor: context.userId, action: "SETTINGS_UPDATED", entity: "fest_settings", entity_id: "1", details: data });
    return { ok: true };
  });

export const listStaff = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data: roles } = await sb.from("user_roles").select("user_id, role, created_at");
    const { data: users } = await sb.auth.admin.listUsers({ perPage: 1000 });
    const emails = new Map((users?.users ?? []).map((u) => [u.id, u.email ?? ""]));
    return (roles ?? []).map((r) => ({ ...r, email: emails.get(r.user_id) ?? "(unknown)" }));
  });

const staffIdSchema = z
  .string()
  .transform(normalizeStaffId)
  .refine(isValidStaffId, "ID must be 2–30 characters (letters, numbers, . _ -)");

/** Admin creates a staff account with a staff ID + password. Public sign-up is disabled. */
export const createStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { staffId: string; password: string; role: Role }) =>
    (() => {
      const r = z.object({ staffId: staffIdSchema, password: z.string().min(6, "Password must be at least 6 characters").max(72), role: z.enum(["admin", "volunteer"]) }).safeParse(i);
      if (!r.success) throw new Error(r.error.issues[0]?.message ?? "Invalid details");
      return r.data;
    })(),
  )
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const email = staffEmail(data.staffId);
    const { data: created, error } = await sb.auth.admin.createUser({ email, password: data.password, email_confirm: true });
    if (error || !created.user) {
      const m = error?.message ?? "";
      if (/already/i.test(m)) throw new Error("That ID is already taken");
      if (/pwned|weak|leaked|password/i.test(m)) throw new Error("That password is too common or weak — pick a more unique one (mix letters, numbers, symbols)");
      throw new Error(m || "Could not create the account");
    }
    const u = created.user;
    const { error: roleErr } = await sb.from("user_roles").insert({ user_id: u.id, role: data.role });
    if (roleErr) {
      await sb.auth.admin.deleteUser(u.id);
      throw new Error("Could not assign the role");
    }
    await sb.from("audit_logs").insert({ actor: context.userId, action: "STAFF_CREATED", entity: "user", entity_id: u.id, details: { staff_id: data.staffId, role: data.role } });
    return { ok: true, staffId: data.staffId };
  });

export const setStaffRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { email: string; role: Role; grant: boolean }) =>
    z.object({ email: z.string().trim().toLowerCase().email(), role: z.enum(["admin", "volunteer"]), grant: z.boolean() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data: users } = await sb.auth.admin.listUsers({ perPage: 1000 });
    const u = users?.users.find((x) => x.email?.toLowerCase() === data.email);
    if (!u) throw new Error("No staff account with that email. Ask them to sign up on the staff login page first.");
    if (!data.grant && u.id === context.userId && data.role === "admin") throw new Error("You cannot remove your own admin role");
    if (data.grant) await sb.from("user_roles").upsert({ user_id: u.id, role: data.role }, { onConflict: "user_id,role" });
    else await sb.from("user_roles").delete().eq("user_id", u.id).eq("role", data.role);
    await sb.from("audit_logs").insert({ actor: context.userId, action: data.grant ? "ROLE_GRANTED" : "ROLE_REVOKED", entity: "user", entity_id: u.id, details: { role: data.role } });
    return { ok: true };
  });

export const checkInTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { token: string; eventId: string | null }) =>
    z.object({ token: z.string().trim().min(6).max(80), eventId: z.string().uuid().nullable() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin", "volunteer"]);
    const { data: ok } = await sb.rpc("hit_rate_limit", { _key: `scan:${context.userId}`, _max: 120, _window_seconds: 60 });
    if (!ok) throw new Error("Too many scans. Slow down for a moment.");
    const { data: res, error } = await sb.rpc("check_in_ticket", {
      _token: data.token,
      _volunteer: context.userId,
      _event_id: data.eventId as string,
    });
    if (error) throw new Error("Validation failed");
    return res as {
      status: "VALID" | "ALREADY_USED" | "PENDING" | "REJECTED" | "INVALID" | "WRONG_EVENT";
      name?: string;
      team_name?: string | null;
      event?: string;
      ref?: string;
      ticket_code?: string;
      participants?: number;
      checked_in_at?: string;
    };
  });

export const recentCheckIns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin", "volunteer"]);
    const { data } = await sb
      .from("check_ins")
      .select("checked_in_at, tickets(ticket_code, registrations(leader_name, team_name, events(name)))")
      .order("checked_in_at", { ascending: false })
      .limit(20);
    return data ?? [];
  });

// ============= Per-event Google Sheets sync =============

export const getEventSheets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data, error } = await sb.from("events").select("id, google_sheet_id").order("sort_order");
    if (error) throw new Error("Could not load event sheets");
    const sheets = await import("@/lib/google-sheets.server");
    const masterId = sheets.getMasterSpreadsheetId();
    return (data ?? []).map((e) => ({
      ...e,
      google_sheet_id: e.google_sheet_id || masterId,
    }));
  });

export const createEventSheet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { id: string }) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data: ev } = await sb.from("events").select("id, name, google_sheet_id").eq("id", data.id).maybeSingle();
    if (!ev) throw new Error("Event not found");
    if (ev.google_sheet_id) throw new Error("This event already has a sheet linked");
    const sheets = await import("@/lib/google-sheets.server");
    const sheetId = await sheets.createEventSpreadsheet(ev.name);
    await sb.from("events").update({ google_sheet_id: sheetId }).eq("id", ev.id);
    await sb.from("audit_logs").insert({ actor: context.userId, action: "SHEET_CREATED", entity: "event", entity_id: ev.id, details: { spreadsheet_id: sheetId } });
    return { sheetId };
  });

export const linkEventSheet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { id: string; url: string }) => z.object({ id: z.string().uuid(), url: z.string().trim().min(20).max(600) }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const sheets = await import("@/lib/google-sheets.server");
    const sheetId = sheets.extractSheetId(data.url);
    if (!sheetId) throw new Error("Paste the full sheet link or the spreadsheet ID");
    const { data: ev } = await sb.from("events").select("id, name").eq("id", data.id).maybeSingle();
    const tab = ev ? await sheets.resolveOrAddEventTab(sheetId, ev.name) : await sheets.firstSheetTitle(sheetId);
    await sheets.ensureHeaders(sheetId, tab);
    await sb.from("events").update({ google_sheet_id: sheetId }).eq("id", data.id);
    await sb.from("audit_logs").insert({ actor: context.userId, action: "SHEET_LINKED", entity: "event", entity_id: data.id, details: { spreadsheet_id: sheetId } });
    return { sheetId, tab };
  });

export const unlinkEventSheet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { id: string }) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { error } = await sb.from("events").update({ google_sheet_id: null }).eq("id", data.id);
    if (error) throw new Error("Could not unlink the sheet");
    await sb.from("audit_logs").insert({ actor: context.userId, action: "SHEET_UNLINKED", entity: "event", entity_id: data.id });
    return { ok: true };
  });

export const backfillEventSheet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { id: string }) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data: ev } = await sb.from("events").select("id, name, google_sheet_id").eq("id", data.id).maybeSingle();
    if (!ev) throw new Error("Event not found");
    const sheets = await import("@/lib/google-sheets.server");
    const sheetId = ev.google_sheet_id || sheets.getMasterSpreadsheetId();
    if (!sheetId) throw new Error("Create or link a sheet for this event first");
    const tab = await sheets.resolveOrAddEventTab(sheetId, ev.name);
    await sheets.ensureHeaders(sheetId, tab);
    const { data: regs, error } = await sb
      .from("registrations")
      .select("ref, leader_name, college, usn, email, mobile, team_name, participant_count, amount, status, created_at, team_members(name, usn)")
      .eq("event_id", ev.id)
      .order("created_at");
    if (error) throw new Error("Could not load registrations");
    const have = await sheets.existingRefs(sheetId, tab);
    const toAdd: { reg: any; teammates: string[] }[] = [];
    for (const r of regs ?? []) {
      if (have.has(r.ref)) continue;
      toAdd.push({
        reg: r,
        teammates: (r.team_members ?? []).map((m: any) => `${m.name}${m.usn ? ` (${m.usn})` : ""}`),
      });
    }
    let added = 0;
    if (toAdd.length > 0) {
      await sheets.appendRegistrationRows(sheetId, tab, toAdd);
      added = toAdd.length;
    }
    await sb.from("audit_logs").insert({ actor: context.userId, action: "SHEET_BACKFILLED", entity: "event", entity_id: ev.id, details: { added } });
    return { added };
  });

export const linkAllToMasterSheet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const sheets = await import("@/lib/google-sheets.server");
    const masterId = sheets.getMasterSpreadsheetId();
    const { data: events, error } = await sb.from("events").select("id, name").order("sort_order");
    if (error) throw new Error("Could not load events");
    const { error: updErr } = await sb.from("events").update({ google_sheet_id: masterId }).is("google_sheet_id", null);
    if (updErr) throw new Error("Could not update events in database: " + updErr.message);
    await sb.from("audit_logs").insert({ actor: context.userId, action: "ALL_SHEETS_LINKED_TO_MASTER", entity: "event", details: { count: events?.length, masterId } });
    return { ok: true, masterId };
  });

export const backfillAllSheets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const { data: events, error } = await sb.from("events").select("id, name, google_sheet_id").order("sort_order");
    if (error || !events) throw new Error("Could not load events");
    const sheets = await import("@/lib/google-sheets.server");
    const masterId = sheets.getMasterSpreadsheetId();
    let totalAdded = 0;
    for (const ev of events) {
      const { data: regs } = await sb
        .from("registrations")
        .select("ref, leader_name, college, usn, email, mobile, team_name, participant_count, amount, status, created_at, team_members(name, usn)")
        .eq("event_id", ev.id)
        .order("created_at");
      if (!regs || regs.length === 0) continue;

      const sheetId = ev.google_sheet_id || masterId;
      const tab = await sheets.resolveOrAddEventTab(sheetId, ev.name);
      await sheets.ensureHeaders(sheetId, tab);
      const have = await sheets.existingRefs(sheetId, tab);
      const toAdd: { reg: any; teammates: string[] }[] = [];
      for (const r of regs) {
        if (have.has(r.ref)) continue;
        toAdd.push({
          reg: r,
          teammates: (r.team_members ?? []).map((m: any) => `${m.name}${m.usn ? ` (${m.usn})` : ""}`),
        });
      }
      if (toAdd.length > 0) {
        await sheets.appendRegistrationRows(sheetId, tab, toAdd);
        totalAdded += toAdd.length;
      }
    }
    await sb.from("audit_logs").insert({ actor: context.userId, action: "ALL_SHEETS_BACKFILLED", entity: "event", details: { totalAdded } });
    return { totalAdded };
  });

export const autoSyncToMasterSheet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin"]);
    const sheets = await import("@/lib/google-sheets.server");
    const masterId = sheets.getMasterSpreadsheetId();

    // 1. Ensure all events in database are linked to master sheet
    await sb.from("events").update({ google_sheet_id: masterId }).is("google_sheet_id", null);

    const { data: events, error } = await sb.from("events").select("id, name, slug, google_sheet_id").order("sort_order");
    if (error || !events) throw new Error("Could not load events: " + error?.message);

    let totalAdded = 0;
    const details: Record<string, number> = {};

    // 2. Sync event-specific tabs (only for events that have registrations)
    for (const ev of events) {
      const { data: regs, error: rErr } = await sb
        .from("registrations")
        .select("ref, leader_name, college, usn, email, mobile, team_name, participant_count, amount, status, created_at, team_members(name, usn)")
        .eq("event_id", ev.id)
        .order("created_at");
      if (rErr || !regs || regs.length === 0) continue;

      const sheetId = ev.google_sheet_id || masterId;
      const tab = await sheets.resolveOrAddEventTab(sheetId, ev.name);
      await sheets.ensureHeaders(sheetId, tab);
      const have = await sheets.existingRefs(sheetId, tab);
      const toAdd: { reg: any; teammates: string[] }[] = [];
      for (const r of regs) {
        if (have.has(r.ref)) continue;
        toAdd.push({
          reg: r,
          teammates: (r.team_members ?? []).map((m: any) => `${m.name}${m.usn ? ` (${m.usn})` : ""}`),
        });
      }
      if (toAdd.length > 0) {
        await sheets.appendRegistrationRows(sheetId, tab, toAdd);
        totalAdded += toAdd.length;
      }
      details[ev.name] = toAdd.length;
    }

    // 3. Ensure master Registrations tab also has all registrations
    try {
      await sheets.ensureTab(masterId, "Registrations");
      const regRows = await sheets.readKeyColumns(masterId, "Registrations");
      const existingInMaster = new Set(regRows.map((r) => r[0]));

      const { data: allRegs } = await sb
        .from("registrations")
        .select("ref, leader_name, email, team_name, amount, status, created_at, event_id, events(slug, is_free)")
        .order("created_at");

      const masterRowsToAdd: (string | number)[][] = [];
      const now = new Date().toISOString();

      for (const r of allRegs ?? []) {
        if (existingInMaster.has(r.ref)) continue;
        const evSlug = (r.events as any)?.slug ?? "";
        const isFree = (r.events as any)?.is_free ?? r.amount === 0;
        const initialStatus = isFree ? "STUDENT_ID_PENDING" : "PAYMENT_DUE";
        masterRowsToAdd.push([
          r.ref,
          r.leader_name,
          r.email,
          evSlug,
          r.team_name ?? "",
          r.amount,
          isFree ? `FREE-${r.ref}` : "",
          "",
          "",
          "",
          "FALSE",
          r.status || initialStatus,
          "",
          "",
          "",
          r.created_at,
          now,
        ]);
      }

      if (masterRowsToAdd.length > 0) {
        await sheets.appendRowsToTab(masterId, "Registrations", masterRowsToAdd);
        totalAdded += masterRowsToAdd.length;
      }
    } catch (mErr) {
      console.warn("Auto-sync master Registrations tab warning:", mErr);
    }

    if (totalAdded > 0) {
      await sb.from("audit_logs").insert({
        actor: context.userId,
        action: "SHEETS_AUTO_SYNCED",
        entity: "event",
        details: { totalAdded, details },
      });
    }

    return { ok: true, totalAdded, details };
  });

export const sendManualTicketEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { registrationId: string }) => z.object({ registrationId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin", "volunteer"]);
    const { sendTicketEmail } = await import("@/lib/ticket-email.server");
    const result = await sendTicketEmail({ registrationId: data.registrationId, sb });
    if (!result.ok) throw new Error(result.error ?? "Failed to send email");
    return { ok: true };
  });

export const sendManualRejectionEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: { registrationId: string; reason: string }) =>
    z.object({ registrationId: z.string().uuid(), reason: z.string().min(1) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin", "volunteer"]);
    const { sendPaymentRejectionEmail } = await import("@/lib/ticket-email.server");
    const result = await sendPaymentRejectionEmail({ registrationId: data.registrationId, reason: data.reason, sb });
    if (!result.ok) throw new Error(result.error ?? "Failed to send email");
    return { ok: true };
  });

export const getQueuedEmailStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin", "volunteer"]);
    const { getQueuedEmailsCount, processQueuedEmails } = await import("@/lib/ticket-email.server");
    const count = await getQueuedEmailsCount(sb);
    if (count > 0) {
      await processQueuedEmails(sb).catch(() => null);
    }
    const finalCount = await getQueuedEmailsCount(sb);
    return { count: finalCount };
  });

export const retryQueuedEmails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await requireRole(context.supabase, context.userId, ["admin", "volunteer"]);
    const { processQueuedEmails } = await import("@/lib/ticket-email.server");
    const result = await processQueuedEmails(sb);
    return result;
  });
