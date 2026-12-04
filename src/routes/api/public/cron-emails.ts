import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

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
    console.error("Historical sheet sync failed", err);
    return Response.json({ error: "Historical sheet sync failed" }, { status: 500 });
  }
}

async function handleRequest({ request }: { request: Request }) {
  const authResponse = await authenticateCronRequest(request);
  if (authResponse) return authResponse;

  const { searchParams } = new URL(request.url);
  if (searchParams.get("action") !== "sync_sheets") {
    return new Response("Participant email automation has ended.", { status: 410 });
  }
  return handleSheetSync(searchParams.get("event"));
}

export const Route = createFileRoute("/api/public/cron-emails")({
  server: {
    handlers: { GET: handleRequest, POST: handleRequest },
  },
});
