// Public (secret-token) ticket PDF download. The 256-bit registration access
// token authorizes the download; only APPROVED registrations with an ACTIVE
// ticket get a PDF. Content-Disposition: attachment makes the download work
// in mobile webviews where client-side blob downloads are silently dropped.
import { createFileRoute } from "@tanstack/react-router";
import { buildTicketPdf } from "@/lib/ticket-pdf";

export const Route = createFileRoute("/api/public/ticket-pdf")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const token = url.searchParams.get("token") ?? "";
        if (!/^[a-f0-9]{64}$/.test(token)) return new Response("Invalid link", { status: 400 });

        const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
        const { sha256Hex } = await import("@/lib/server-utils");

        const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
        await sb.rpc("hit_rate_limit", { _key: `ticketpdf:${ip}`, _max: 60, _window_seconds: 600 });

        const { data: reg } = await sb
          .from("registrations")
          .select("id, ref, leader_name, team_name, participant_count, status, events(name, instructions)")
          .eq("access_token_hash", await sha256Hex(token))
          .maybeSingle();
        if (!reg || reg.status !== "APPROVED") return new Response("No ticket available", { status: 404 });

        const [{ data: ticket }, { data: settings }, { data: members }] = await Promise.all([
          sb.from("tickets").select("ticket_code, token, status").eq("registration_id", reg.id).eq("status", "ACTIVE").maybeSingle(),
          sb.from("fest_settings").select("fest_name, event_dates, venue, logo_url").eq("id", 1).single(),
          sb.from("team_members").select("name").eq("registration_id", reg.id).order("position"),
        ]);
        if (!ticket) return new Response("No ticket available", { status: 404 });

        const QR = await import("qrcode");
        const qr = QR.create(ticket.token, { errorCorrectionLevel: "M" });

        let logoBytes: Uint8Array | null = null;
        if (settings?.logo_url) {
          try {
            const res = await fetch(new URL(settings.logo_url, url.origin));
            if (res.ok) logoBytes = new Uint8Array(await res.arrayBuffer());
          } catch {
            /* logo optional */
          }
        }

        const ev = Array.isArray(reg.events) ? reg.events[0] : reg.events;
        const bytes = await buildTicketPdf({
          festName: settings?.fest_name ?? "INARA",
          dates: settings?.event_dates ?? "",
          venue: settings?.venue ?? "",
          logoBytes,
          eventName: ev?.name ?? "Event",
          leaderName: reg.leader_name,
          teamName: reg.team_name,
          ref: reg.ref,
          ticketCode: ticket.ticket_code,
          participants: reg.participant_count,
          qrModules: { size: qr.modules.size, data: qr.modules.data },
          members: [reg.leader_name, ...(members ?? []).map((m) => m.name)],
          instructions: ev?.instructions ?? "",
        });

        return new Response(bytes as unknown as BodyInit, {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="INARA-ticket-${ticket.ticket_code}.pdf"`,
            "Cache-Control": "private, no-store",
          },
        });
      },
    },
  },
});
