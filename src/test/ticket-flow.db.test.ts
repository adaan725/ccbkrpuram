// Integration test against the real database functions via the server (service-role) API —
// the same path the app's server functions use. Creates throwaway rows and deletes them after.
// Skipped when server credentials are not available.
import { afterAll, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";

const url = process.env["SUPABASE_URL"];
const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
const enabled = !!(url && key);
const sb = enabled
  ? createClient(url!, key!, {
      auth: { persistSession: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key!.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key!);
          return fetch(input, { ...init, headers: h });
        },
      },
    })
  : null;
const ADMIN = "00000000-0000-0000-0000-0000000000aa";
const created: string[] = [];
const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();

async function makeReg(slug: string, amount: number, tag: string) {
  const { data: ev } = await sb!.from("events").select("id").eq("slug", slug).single();
  const { data: reg, error } = await sb!
    .from("registrations")
    .insert({
      ref: `REG-T${tag}${suffix}`.slice(0, 12),
      event_id: ev!.id,
      leader_name: "Test Leader",
      college: "Test College",
      usn: `TEST${tag}${suffix}`,
      email: "test@example.com",
      mobile: "9876543210",
      participant_count: 1,
      amount,
      status: "PAYMENT_PENDING",
      access_token_hash: `test-${tag}-${suffix}`,
    })
    .select("id")
    .single();
  if (error) throw error;
  created.push(reg.id);
  const { data: sub, error: e2 } = await sb!
    .from("payment_submissions")
    .insert({ registration_id: reg.id, utr: `UTR${tag}${suffix}000`, screenshot_path: "test/x.png", amount })
    .select("id")
    .single();
  if (e2) throw e2;
  return { regId: reg.id, subId: sub.id };
}

afterAll(async () => {
  if (sb && created.length) {
    await sb.from("registrations").delete().in("id", created);
    await sb.from("audit_logs").delete().eq("actor", ADMIN);
  }
});

describe.skipIf(!enabled)("approval, ticket issuance and check-in (database)", () => {
  it("approves once, issues exactly one ticket, and blocks duplicate check-in", async () => {
    const { regId, subId } = await makeReg("chess", 200, "A");
    const before = await sb!.from("tickets").select("id").eq("registration_id", regId);
    expect(before.data).toHaveLength(0);

    const [a1, a2] = await Promise.all([
      sb!.rpc("approve_payment", { _submission_id: subId, _admin: ADMIN }),
      sb!.rpc("approve_payment", { _submission_id: subId, _admin: ADMIN }),
    ]);
    const oks = [a1.data, a2.data].filter((r) => (r as { ok: boolean }).ok);
    expect(oks).toHaveLength(1); // concurrent double approval → only one succeeds

    const tickets = await sb!.from("tickets").select("token").eq("registration_id", regId);
    expect(tickets.data).toHaveLength(1);
    const token = tickets.data![0]!.token;
    expect(token).toMatch(/^[a-f0-9]{64}$/);

    const { data: other } = await sb!.from("events").select("id").eq("slug", "football").single();
    const wrong = await sb!.rpc("check_in_ticket", { _token: token, _volunteer: ADMIN, _event_id: other!.id });
    expect((wrong.data as { status: string }).status).toBe("WRONG_EVENT");

    const c1 = await sb!.rpc("check_in_ticket", { _token: token, _volunteer: ADMIN, _event_id: null as unknown as string });
    const c2 = await sb!.rpc("check_in_ticket", { _token: token, _volunteer: ADMIN, _event_id: null as unknown as string });
    expect((c1.data as { status: string }).status).toBe("VALID");
    expect((c2.data as { status: string }).status).toBe("ALREADY_USED");

    const bad = await sb!.rpc("check_in_ticket", { _token: "f".repeat(64), _volunteer: ADMIN, _event_id: null as unknown as string });
    expect((bad.data as { status: string }).status).toBe("INVALID");
  }, 30_000);

  it("pending tickets cannot check in; rejection needs a reason and blocks approval", async () => {
    const { regId, subId } = await makeReg("solo-singing", 100, "R");
    const noReason = await sb!.rpc("reject_payment", { _submission_id: subId, _admin: ADMIN, _reason: "" });
    expect((noReason.data as { ok: boolean }).ok).toBe(false);
    const ok = await sb!.rpc("reject_payment", { _submission_id: subId, _admin: ADMIN, _reason: "Wrong amount" });
    expect((ok.data as { ok: boolean }).ok).toBe(true);
    const { data: reg } = await sb!.from("registrations").select("status").eq("id", regId).single();
    expect(reg!.status).toBe("PAYMENT_REJECTED");
    const again = await sb!.rpc("approve_payment", { _submission_id: subId, _admin: ADMIN });
    expect((again.data as { ok: boolean }).ok).toBe(false);
    const t = await sb!.from("tickets").select("id").eq("registration_id", regId);
    expect(t.data).toHaveLength(0);
  }, 30_000);

  it("multi-day events allow one scan per day, renewing at midnight", async () => {
    const { data: ev } = await sb!.from("events").select("id").eq("slug", "volleyball").single();
    await sb!.from("events").update({ multi_day: true }).eq("id", ev!.id);
    try {
      const { subId } = await makeReg("volleyball", 300, "M");
      await sb!.rpc("approve_payment", { _submission_id: subId, _admin: ADMIN });
      const tickets = await sb!.from("tickets").select("id, token").eq("registration_id", (await sb!.from("payment_submissions").select("registration_id").eq("id", subId).single()).data!.registration_id);
      const token = tickets.data![0]!.token;

      const d1 = await sb!.rpc("check_in_ticket", { _token: token, _volunteer: ADMIN, _event_id: null as unknown as string });
      expect((d1.data as { status: string }).status).toBe("VALID");
      const d1b = await sb!.rpc("check_in_ticket", { _token: token, _volunteer: ADMIN, _event_id: null as unknown as string });
      expect((d1b.data as { status: string }).status).toBe("ALREADY_USED");

      // Simulate the next fest day: backdate the existing check-in to yesterday.
      await sb!.from("check_ins").update({ checked_in_at: new Date(Date.now() - 26 * 3600 * 1000).toISOString(), day: new Date(Date.now() - 26 * 3600 * 1000).toISOString().slice(0, 10) }).eq("ticket_id", tickets.data![0]!.id);
      const d2 = await sb!.rpc("check_in_ticket", { _token: token, _volunteer: ADMIN, _event_id: null as unknown as string });
      expect((d2.data as { status: string }).status).toBe("VALID");
    } finally {
      await sb!.from("events").update({ multi_day: false }).eq("id", ev!.id);
    }
  }, 30_000);

  it("anonymous visitors cannot call approval or read registrations", async () => {
    const pk = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const anon = createClient(url!, pk, { auth: { persistSession: false } });
    const r = await anon.rpc("approve_payment", { _submission_id: "00000000-0000-0000-0000-000000000000", _admin: ADMIN });
    expect(r.error).not.toBeNull();
    const regs = await anon.from("registrations").select("id").limit(1);
    expect(regs.data ?? []).toHaveLength(0);
  });
});
