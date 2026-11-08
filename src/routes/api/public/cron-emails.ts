import { createFileRoute } from "@tanstack/react-router";

async function handleSheetSync() {
  const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
  const { data: events, error } = await sb.from("events").select("id, name, google_sheet_id").order("sort_order");
  if (error || !events) return Response.json({ error: "Could not load events: " + error?.message }, { status: 500 });
  const sheets = await import("@/lib/google-sheets.server");
  const masterId = sheets.getMasterSpreadsheetId();
  let totalAdded = 0;
  const details: Record<string, number> = {};
  for (const ev of events) {
    const sheetId = ev.google_sheet_id || masterId;
    const tab = await sheets.resolveOrAddEventTab(sheetId, ev.name);
    await sheets.ensureHeaders(sheetId, tab);
    const { data: regs } = await sb
      .from("registrations")
      .select("ref, leader_name, college, usn, email, mobile, team_name, participant_count, amount, status, created_at, team_members(name, usn)")
      .eq("event_id", ev.id)
      .order("created_at");
    const have = await sheets.existingRefs(sheetId, tab);
    let addedForEvent = 0;
    for (const r of regs ?? []) {
      if (have.has(r.ref)) continue;
      await sheets.appendRegistrationRow(sheetId, tab, r as any, (r.team_members ?? []).map((m: any) => `${m.name}${m.usn ? ` (${m.usn})` : ""}`));
      addedForEvent++;
      totalAdded++;
    }
    details[ev.name] = addedForEvent;
  }
  return Response.json({ ok: true, totalAdded, details });
}

export const Route = createFileRoute("/api/public/cron-emails")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get("action") === "sync_sheets") {
          return await handleSheetSync();
        }

        const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
        const { processQueuedEmails, getQueuedEmailsCount } = await import("@/lib/ticket-email.server");

        const countBefore = await getQueuedEmailsCount(sb);
        if (countBefore === 0) {
          return Response.json({ ok: true, message: "Queue is empty", pending: 0 });
        }

        const result = await processQueuedEmails(sb);
        return Response.json({
          ok: true,
          before: countBefore,
          ...result,
        });
      },
      POST: async ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get("action") === "sync_sheets") {
          return await handleSheetSync();
        }

        const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
        const { processQueuedEmails } = await import("@/lib/ticket-email.server");
        const result = await processQueuedEmails(sb);
        return Response.json({ ok: true, ...result });
      },
    },
  },
});
