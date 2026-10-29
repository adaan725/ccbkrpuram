import { createFileRoute } from "@tanstack/react-router";
import { ALLOWED_PROOF_TYPES, MAX_PROOF_BYTES, sniffImageType, utrSchema } from "@/lib/registration-schema";
import { clientIp, sha256Hex } from "@/lib/server-utils";

const json = (body: unknown, status = 200) => Response.json(body, { status });

export const Route = createFileRoute("/api/public/payment-proof")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
        const { data: allowed } = await sb.rpc("hit_rate_limit", {
          _key: `proof:${clientIp(request.headers)}`,
          _max: 10,
          _window_seconds: 3600,
        });
        if (!allowed) return json({ error: "Too many uploads. Try again later." }, 429);

        let form: FormData;
        try {
          form = await request.formData();
        } catch {
          return json({ error: "Invalid upload" }, 400);
        }
        const token = String(form.get("token") ?? "");
        const utrParse = utrSchema.safeParse(String(form.get("utr") ?? ""));
        const file = form.get("file");
        if (!/^[a-f0-9]{64}$/.test(token)) return json({ error: "Invalid link" }, 400);
        if (!utrParse.success) return json({ error: utrParse.error.issues[0]?.message ?? "Invalid UTR" }, 400);
        if (!(file instanceof File)) return json({ error: "Attach a payment screenshot" }, 400);
        if (file.size > MAX_PROOF_BYTES) return json({ error: "Screenshot must be 5 MB or smaller" }, 400);
        if (!(ALLOWED_PROOF_TYPES as readonly string[]).includes(file.type))
          return json({ error: "Only JPG, PNG or WebP images are allowed" }, 400);
        const bytes = new Uint8Array(await file.arrayBuffer());
        const sniffed = sniffImageType(bytes);
        if (!sniffed) return json({ error: "File is not a valid JPG, PNG or WebP image" }, 400);

        const { data: reg } = await sb
          .from("registrations")
          .select("id, status, amount, ref")
          .eq("access_token_hash", await sha256Hex(token))
          .maybeSingle();
        if (!reg) return json({ error: "Registration not found" }, 404);
        if (reg.status !== "PAYMENT_DUE" && reg.status !== "PAYMENT_REJECTED")
          return json({ error: "Payment proof has already been submitted for this registration" }, 409);

        const ext = sniffed === "image/jpeg" ? "jpg" : sniffed === "image/png" ? "png" : "webp";
        const path = `${reg.id}/${crypto.randomUUID()}.${ext}`;
        const up = await sb.storage.from("payment-proofs").upload(path, bytes, { contentType: sniffed });
        if (up.error) return json({ error: "Upload failed. Please try again." }, 500);

        const utr = utrParse.data.toUpperCase();
        // Duplicate pre-check: same UTR already claimed by another registration.
        // The unique index still guards the concurrent race; this flags the
        // submission for admin review instead of silently overwriting.
        const { data: prior } = await sb
          .from("payment_submissions")
          .select("id, registrations!inner(id)")
          .ilike("utr", utr)
          .neq("registration_id", reg.id)
          .limit(1);
        const duplicate = (prior ?? []).length > 0;

        const { data: inserted, error } = await sb
          .from("payment_submissions")
          .insert({
            registration_id: reg.id,
            utr,
            screenshot_path: path,
            amount: reg.amount,
            duplicate_flag: duplicate,
          })
          .select("id")
          .single();
        if (error) {
          await sb.storage.from("payment-proofs").remove([path]);
          if (error.code === "23505")
            return json({ error: "This transaction reference has already been submitted for this registration" }, 409);
          return json({ error: "Could not record payment. Please try again." }, 500);
        }
        // Only move forward from a payable state (guards concurrent double submit).
        await sb
          .from("registrations")
          .update({ status: "PAYMENT_PENDING", updated_at: new Date().toISOString() })
          .eq("id", reg.id)
          .in("status", ["PAYMENT_DUE", "PAYMENT_REJECTED"]);
        await sb.from("audit_logs").insert({
          action: "PAYMENT_SUBMITTED",
          entity: "registration",
          entity_id: reg.id,
          details: { ref: reg.ref, utr, duplicate },
        });
        // Automated screenshot screening (OCR + amount/UTR/duplicate checks).
        // Never throws; failures are recorded as REVIEW_REQUIRED. This is only
        // a pre-check — an admin still verifies and approves manually.
        const { screenPaymentSubmission } = await import("@/lib/screening.server");
        await screenPaymentSubmission(sb, inserted.id);
        return json({ ok: true });
      },
    },
  },
});
