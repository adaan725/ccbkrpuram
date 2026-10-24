import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { z } from "zod";
import { registrationSchema } from "@/lib/registration-schema";
import { calculateFee, validateParticipantCount } from "@/lib/fees";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function publicClient() {
  const { createClient } = await import("@supabase/supabase-js");
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

async function rateLimit(key: string, max: number, windowSeconds: number) {
  const sb = await admin();
  const { data, error } = await sb.rpc("hit_rate_limit", { _key: key, _max: max, _window_seconds: windowSeconds });
  if (error) throw new Error("Service temporarily unavailable");
  if (!data) throw new Error("Too many attempts. Please wait a few minutes and try again.");
}

async function ip() {
  const { clientIp } = await import("@/lib/server-utils");
  return clientIp(new Headers(getRequestHeaders() as unknown as HeadersInit));
}

export const getFestData = createServerFn({ method: "GET" }).handler(async () => {
  const sb = await publicClient();
  const [s, e] = await Promise.all([
    sb.from("fest_settings").select("*").eq("id", 1).single(),
    sb.from("events").select("*").order("sort_order"),
  ]);
  if (s.error || e.error) throw new Error("Could not load fest data");
  return { settings: s.data, events: e.data.map(({ google_sheet_id: _sheet, ...ev }) => ev) };
});

export const createRegistration = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => registrationSchema.parse(input))
  .handler(async ({ data }) => {
    const { randomHex, randomRef, sha256Hex } = await import("@/lib/server-utils");
    await rateLimit(`reg:${await ip()}`, 15, 3600);
    const sb = await admin();
    const { data: ev } = await sb.from("events").select("*").eq("slug", data.event_slug).maybeSingle();
    if (!ev) throw new Error("Event not found");
    if (!ev.registration_open) throw new Error("Registrations for this event are closed");

    const count = 1 + data.members.length;
    const sizeErr = validateParticipantCount(ev, count);
    if (sizeErr) throw new Error(sizeErr);
    if (count > 1 && !data.team_name) throw new Error("Team name is required for team entries");
    if (ev.requires_gender && !data.gender) throw new Error("Please select a division");
    const usns = [data.usn, ...data.members.map((m) => m.usn).filter(Boolean)].map((u) => u!.toLowerCase());
    if (new Set(usns).size !== usns.length) throw new Error("Each participant must have a different USN");

    if (ev.capacity) {
      const { count: used } = await sb
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("event_id", ev.id)
        .neq("status", "CANCELLED");
      if ((used ?? 0) >= ev.capacity) throw new Error("This event is full");
    }

    const amount = calculateFee(ev, count); // server-side authoritative fee
    const token = randomHex(32);
    const ref = randomRef();
    const { data: reg, error } = await sb
      .from("registrations")
      .insert({
        ref,
        event_id: ev.id,
        leader_name: data.leader_name,
        college: data.college,
        usn: data.usn.toUpperCase(),
        email: data.email.toLowerCase(),
        mobile: data.mobile,
        gender: ev.requires_gender ? data.gender ?? null : null,
        team_name: count > 1 ? data.team_name || null : null,
        participant_count: count,
        amount,
        access_token_hash: await sha256Hex(token),
      })
      .select("id, status, created_at")
      .single();
    if (error) {
      if (error.code === "23505") throw new Error("This USN is already registered for this event");
      throw new Error("Could not save registration. Please try again.");
    }
    if (data.members.length) {
      const { error: mErr } = await sb.from("team_members").insert(
        data.members.map((m, i) => ({
          registration_id: reg.id,
          position: i + 1,
          name: m.name,
          usn: m.usn ? m.usn.toUpperCase() : null,
          mobile: m.mobile || null,
          gender: m.gender ?? null,
        })),
      );
      if (mErr) {
        await sb.from("registrations").delete().eq("id", reg.id);
        throw new Error("Could not save team members. Please try again.");
      }
    }
    if (ev.google_sheet_id) {
      try {
        const sheets = await import("@/lib/google-sheets.server");
        await sheets.appendRegistrationRow(
          ev.google_sheet_id,
          ev.name,
          {
            ref,
            leader_name: data.leader_name,
            college: data.college,
            usn: data.usn.toUpperCase(),
            email: data.email.toLowerCase(),
            mobile: data.mobile,
            team_name: count > 1 ? data.team_name || null : null,
            participant_count: count,
            amount,
            status: reg.status,
            created_at: reg.created_at,
          },
          data.members.map((m) => `${m.name}${m.usn ? ` (${m.usn.toUpperCase()})` : ""}`),
        );
      } catch (err) {
        console.error("Google Sheet sync failed for", ref, err);
        await sb
          .from("audit_logs")
          .insert({ action: "SHEET_SYNC_FAILED", entity: "registration", entity_id: reg.id, details: { error: String((err as Error)?.message ?? err).slice(0, 400) } })
          .then(
            () => undefined,
            () => undefined,
          );
      }
    }
    return { ref, token, amount };
  });

export const getRegistrationByToken = createServerFn({ method: "POST" })
  .inputValidator((input: { token: string }) => z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }).parse(input))
  .handler(async ({ data }) => {
    const { sha256Hex } = await import("@/lib/server-utils");
    await rateLimit(`view:${await ip()}`, 120, 600);
    const sb = await admin();
    const { data: reg } = await sb
      .from("registrations")
      .select("id, student_id_path, ref, leader_name, college, usn, email, mobile, gender, team_name, participant_count, amount, status, rejection_reason, created_at, events(*)")
      .eq("access_token_hash", await sha256Hex(data.token))
      .maybeSingle();
    if (!reg) return null;
    const [members, subs, ticket, settings] = await Promise.all([
      sb.from("team_members").select("position, name, usn, gender").eq("registration_id", reg.id).order("position"),
      sb.from("payment_submissions").select("utr, status, created_at, rejection_reason, screening_status, screening_reason").eq("registration_id", reg.id).order("created_at", { ascending: false }),
      reg.status === "APPROVED"
        ? sb.from("tickets").select("ticket_code, token, status, issued_at").eq("registration_id", reg.id).eq("status", "ACTIVE").maybeSingle()
        : Promise.resolve({ data: null }),
      sb.from("fest_settings").select("*").eq("id", 1).single(),
    ]);
    let checkedInAt: string | null = null;
    if (ticket.data) {
      const { data: t } = await sb.from("tickets").select("check_ins(checked_in_at)").eq("token", ticket.data.token).single();
      const ci = (t as { check_ins: { checked_in_at: string } | { checked_in_at: string }[] | null } | null)?.check_ins;
      checkedInAt = Array.isArray(ci) ? ci[0]?.checked_in_at ?? null : ci?.checked_in_at ?? null;
    }
    const { id: _id, student_id_path, ...safe } = reg;
    return {
      registration: safe,
      student_id_uploaded: Boolean(student_id_path),
      members: members.data ?? [],
      submissions: subs.data ?? [],
      ticket: ticket.data ? { ...ticket.data, checked_in_at: checkedInAt } : null,
      settings: settings.data,
    };
  });

export const lookupRegistration = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        ref: z.string().trim().toUpperCase().regex(/^REG-[A-Z0-9]{8}$/, "Enter a valid registration ID like REG-AB12CD34"),
        email: z.string().trim().toLowerCase().email(),
        mobile: z.string().trim().min(10).max(16),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { randomHex, sha256Hex } = await import("@/lib/server-utils");
    await rateLimit(`lookup:${await ip()}`, 8, 900);
    await rateLimit(`lookup-ref:${data.ref}`, 5, 900);
    const sb = await admin();
    const { data: reg } = await sb.from("registrations").select("id, mobile").eq("ref", data.ref).eq("email", data.email).maybeSingle();
    const digits = (s: string) => s.replace(/\D/g, "").slice(-10);
    if (!reg || digits(reg.mobile) !== digits(data.mobile)) {
      throw new Error("No registration matches those details");
    }
    // Issue a fresh private link; older links stop working.
    const token = randomHex(32);
    await sb.from("registrations").update({ access_token_hash: await sha256Hex(token) }).eq("id", reg.id);
    await sb.from("audit_logs").insert({ action: "ACCESS_LINK_REISSUED", entity: "registration", entity_id: reg.id });
    return { token };
  });
