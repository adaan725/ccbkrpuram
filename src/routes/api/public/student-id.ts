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
    const { data: reg } = await sb.from("registrations").select("id, student_id_path").eq("access_token_hash", hash).maybeSingle();
    if (!reg) return Response.json({ error: "Registration not found" }, { status: 404 });
    const path = `${reg.id}/${crypto.randomUUID()}.jpg`;
    const upload = await sb.storage.from("student-ids").upload(path, bytes, { contentType: "image/jpeg" });
    if (upload.error) return Response.json({ error: "Student ID upload failed" }, { status: 500 });
    const { data: saved, error } = await sb.from("registrations").update({ student_id_path: path }).eq("id", reg.id).eq("access_token_hash", hash).select("id").maybeSingle();
    if (error || !saved) { await sb.storage.from("student-ids").remove([path]); return Response.json({ error: "Could not save student ID. Try again." }, { status: 409 }); }
    if (reg.student_id_path) await sb.storage.from("student-ids").remove([reg.student_id_path]);
    return Response.json({ ok: true });
  } } },
});