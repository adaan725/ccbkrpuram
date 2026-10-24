// Integration test against the real database functions. Runs inside a transaction that is
// always rolled back, so it leaves no data behind. Skipped when no database is configured.
import { describe, expect, it } from "vitest";
import postgres from "postgres";

const hasDb = !!(process.env["PGHOST"] || process.env["SUPABASE_DB_URL"]);

class Rollback extends Error {}

describe.skipIf(!hasDb)("approval, ticket issuance and check-in (database)", () => {
  it("approves once, issues one ticket, and blocks duplicate check-in", async () => {
    const sql = process.env["PGHOST"] ? postgres({ max: 1 }) : postgres(process.env["SUPABASE_DB_URL"]!, { max: 1 });
    const results: Record<string, unknown> = {};
    try {
      await sql.begin(async (tx) => {
        await tx`set local role service_role`;
        const admin = "00000000-0000-0000-0000-0000000000aa";
        const [ev] = await tx`select id from public.events where slug = 'group-singing'`;
        const [reg] = await tx`
          insert into public.registrations(ref, event_id, leader_name, college, usn, email, mobile, team_name, participant_count, amount, status, access_token_hash)
          values ('REG-TESTTEST', ${ev!.id}, 'Test Leader', 'Test College', 'TEST001', 't@example.com', '9876543210', 'Testers', 3, 300, 'PAYMENT_PENDING', 'testhash')
          returning id`;
        const [sub] = await tx`
          insert into public.payment_submissions(registration_id, utr, screenshot_path, amount)
          values (${reg!.id}, 'UTRTEST12345', 'x/y.png', 300) returning id`;

        // Pending ticket cannot exist before approval
        const [none] = await tx`select count(*)::int as n from public.tickets where registration_id = ${reg!.id}`;
        results["ticketsBefore"] = none!.n;

        const [a1] = await tx`select public.approve_payment(${sub!.id}, ${admin}) as r`;
        const [a2] = await tx`select public.approve_payment(${sub!.id}, ${admin}) as r`;
        results["first"] = a1!.r;
        results["second"] = a2!.r;
        const [cnt] = await tx`select count(*)::int as n from public.tickets where registration_id = ${reg!.id}`;
        results["ticketsAfter"] = cnt!.n;
        const [t] = await tx`select token, length(token) as len from public.tickets where registration_id = ${reg!.id}`;
        results["tokenLen"] = t!.len;

        const [c1] = await tx`select public.check_in_ticket(${t!.token}, ${admin}, null) as r`;
        const [c2] = await tx`select public.check_in_ticket(${t!.token}, ${admin}, null) as r`;
        const [bad] = await tx`select public.check_in_ticket('deadbeef', ${admin}, null) as r`;
        const [other] = await tx`select id from public.events where slug = 'chess'`;
        const [wrong] = await tx`select public.check_in_ticket(${t!.token}, ${admin}, ${other!.id}) as r`;
        results["c1"] = c1!.r;
        results["c2"] = c2!.r;
        results["bad"] = bad!.r;
        results["wrong"] = wrong!.r;
        const [audit] = await tx`select count(*)::int as n from public.audit_logs where entity_id = ${reg!.id}::text and action = 'PAYMENT_APPROVED'`;
        results["audit"] = audit!.n;
        throw new Rollback();
      });
    } catch (e) {
      if (!(e instanceof Rollback)) throw e;
    } finally {
      await sql.end();
    }
    expect(results["ticketsBefore"]).toBe(0);
    expect((results["first"] as { ok: boolean }).ok).toBe(true);
    expect((results["second"] as { ok: boolean }).ok).toBe(false);
    expect(results["ticketsAfter"]).toBe(1);
    expect(results["tokenLen"]).toBe(64);
    expect((results["c1"] as { status: string }).status).toBe("VALID");
    expect((results["c2"] as { status: string }).status).toBe("ALREADY_USED");
    expect((results["bad"] as { status: string }).status).toBe("INVALID");
    expect(["WRONG_EVENT", "ALREADY_USED"]).toContain((results["wrong"] as { status: string }).status);
    expect(results["audit"]).toBe(1);
  }, 30_000);

  it("rejection requires a reason and lets the student resubmit", async () => {
    const sql = process.env["PGHOST"] ? postgres({ max: 1 }) : postgres(process.env["SUPABASE_DB_URL"]!, { max: 1 });
    const out: Record<string, unknown> = {};
    try {
      await sql.begin(async (tx) => {
        await tx`set local role service_role`;
        const admin = "00000000-0000-0000-0000-0000000000aa";
        const [ev] = await tx`select id from public.events where slug = 'chess'`;
        const [reg] = await tx`
          insert into public.registrations(ref, event_id, leader_name, college, usn, email, mobile, participant_count, amount, status, access_token_hash)
          values ('REG-TESTREJ1', ${ev!.id}, 'R', 'C', 'TESTREJ', 'r@example.com', '9876543210', 1, 200, 'PAYMENT_PENDING', 'testhash2') returning id`;
        const [sub] = await tx`insert into public.payment_submissions(registration_id, utr, screenshot_path, amount) values (${reg!.id}, 'UTRREJ123456', 'p', 200) returning id`;
        const [noReason] = await tx`select public.reject_payment(${sub!.id}, ${admin}, '') as r`;
        const [ok] = await tx`select public.reject_payment(${sub!.id}, ${admin}, 'Wrong amount') as r`;
        const [st] = await tx`select status from public.registrations where id = ${reg!.id}`;
        // resubmission with the same UTR is allowed once the old one is rejected
        await tx`insert into public.payment_submissions(registration_id, utr, screenshot_path, amount) values (${reg!.id}, 'UTRREJ123456', 'p2', 200)`;
        const [approve] = await tx`select public.approve_payment(${sub!.id}, ${admin}) as r`;
        out["noReason"] = noReason!.r; out["ok"] = ok!.r; out["status"] = st!.status; out["approveRejected"] = approve!.r;
        throw new Rollback();
      });
    } catch (e) {
      if (!(e instanceof Rollback)) throw e;
    } finally {
      await sql.end();
    }
    expect((out["noReason"] as { ok: boolean }).ok).toBe(false);
    expect((out["ok"] as { ok: boolean }).ok).toBe(true);
    expect(out["status"]).toBe("PAYMENT_REJECTED");
    expect((out["approveRejected"] as { ok: boolean }).ok).toBe(false);
  }, 30_000);
});
