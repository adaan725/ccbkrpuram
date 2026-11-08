import { createFileRoute } from "@tanstack/react-router";
import { clientIp, sha256Hex } from "@/lib/server-utils";
import { validateStudentId } from "@/lib/registration-schema";

export const Route = createFileRoute("/api/public/student-id")({
  server: { handlers: { POST: async ({ request }) => {
    if (Number(request.headers.get("content-length")) > 6 * 1024 * 1024) return Response.json({ error: "Student ID must be 5 MB or smaller" }, { status: 413 });
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const { data: allowed } = await sb.rpc("hit_rate_limit", { _key: `student-id:${clientIp(request.headers)}`, _max: 10, _window_seconds: 3600 });
    if (!allowed) return Response.json({ error: "Too many uploads. Try again later." }, { status: 429 });
    let form: FormData;
    try { form = await request.formData(); } catch { return Response.json({ error: "Invalid upload" }, { status: 400 }); }
    const token = String(form.get("token") ?? "");
    const file = form.get("file");
    if (!/^[a-f0-9]{64}$/.test(token) || !(file instanceof File)) return Response.json({ error: "Invalid link or missing student ID" }, { status: 400 });
    if (file.size > 5 * 1024 * 1024) return Response.json({ error: "Student ID must be 5 MB or smaller" }, { status: 400 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const invalid = validateStudentId(bytes, file.size, file.type);
    if (invalid) return Response.json({ error: invalid }, { status: 400 });
    const hash = await sha256Hex(token);
    const { data: reg } = await sb.from("registrations").select("id, ref, amount, student_id_path").eq("access_token_hash", hash).maybeSingle();
    if (!reg) return Response.json({ error: "Registration not found" }, { status: 404 });
    const path = `${reg.id}/${crypto.randomUUID()}.jpg`;
    const upload = await sb.storage.from("student-ids").upload(path, bytes, { contentType: "image/jpeg" });
    if (upload.error) return Response.json({ error: "Student ID upload failed" }, { status: 500 });
    const updatePayload: { student_id_path: string; status?: string } = { student_id_path: path };
    if (reg.amount === 0) {
      updatePayload.status = "PAYMENT_PENDING";
    }
    const { data: saved, error } = await sb.from("registrations").update(updatePayload).eq("id", reg.id).eq("access_token_hash", hash).select("id").maybeSingle();
    if (error || !saved) { await sb.storage.from("student-ids").remove([path]); return Response.json({ error: "Could not save student ID. Try again." }, { status: 409 }); }
    if (reg.student_id_path && reg.student_id_path !== path) await sb.storage.from("student-ids").remove([reg.student_id_path]);

    // If free event, register into review queue for admin verification
    if (reg.amount === 0) {
      const { data: existingSub } = await sb.from("payment_submissions").select("id").eq("registration_id", reg.id).maybeSingle();
      let subId = existingSub?.id;
      if (existingSub) {
        await sb.from("payment_submissions").update({
          screenshot_path: path,
          status: "SUBMITTED",
          screening_status: "REVIEW_REQUIRED",
          screening_reason: "Student ID re-uploaded for verification",
          rejection_reason: null,
        }).eq("id", existingSub.id);
      } else {
        const { data: insertedSub } = await sb.from("payment_submissions").insert({
          registration_id: reg.id,
          utr: `FREE-${reg.ref}`,
          screenshot_path: path,
          amount: 0,
          status: "SUBMITTED",
          screening_status: "REVIEW_REQUIRED",
          screening_reason: "Student ID verification required",
        }).select("id").single();
        subId = insertedSub?.id;
      }

      if (subId) {
        try {
          const { syncPaymentToSheet } = await import("@/lib/payment-sheet-sync.server");
          await syncPaymentToSheet(sb, subId, "STUDENT_ID_UPLOADED", "Student ID verification required", "system");
        } catch (syncErr) {
          console.warn("Failed to sync free student ID to sheet:", syncErr);
        }
      }
    }

    await sb.from("audit_logs").insert({
      action: "STUDENT_ID_UPLOADED",
      entity: "registration",
      entity_id: reg.id,
      details: { ref: reg.ref, path, is_free: reg.amount === 0 },
    });

    return Response.json({ ok: true });
  } } },
});