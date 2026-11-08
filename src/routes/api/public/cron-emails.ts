import { createFileRoute } from "@tanstack/react-router";

async function handleSheetSync(eventSlug?: string | null) {
  try {
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    let query = sb.from("events").select("id, name, slug, google_sheet_id").order("sort_order");
    if (eventSlug) {
      query = query.eq("slug", eventSlug);
    }
    const { data: events, error } = await query;
    if (error || !events) return Response.json({ error: "Could not load events: " + error?.message }, { status: 500 });
    const sheets = await import("@/lib/google-sheets.server");
    const masterId = sheets.getMasterSpreadsheetId();
    let totalAdded = 0;
    const details: Record<string, number> = {};
    for (const ev of events) {
      const { data: regs, error: rErr } = await sb
        .from("registrations")
        .select("ref, leader_name, college, usn, email, mobile, team_name, participant_count, amount, status, created_at, team_members(name, usn)")
        .eq("event_id", ev.id)
        .order("created_at");
      if (rErr) {
        details[ev.name] = -1;
        continue;
      }
      if (!regs || regs.length === 0) {
        details[ev.name] = 0;
        continue;
      }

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
    return Response.json({ ok: true, totalAdded, details });
  } catch (err: any) {
    return Response.json({ error: String(err?.message ?? err), stack: String(err?.stack ?? "") }, { status: 500 });
  }
}

export const Route = createFileRoute("/api/public/cron-emails")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get("action") === "sync_sheets") {
          return await handleSheetSync(url.searchParams.get("event"));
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
