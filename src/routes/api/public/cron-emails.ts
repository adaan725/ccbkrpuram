import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/cron-emails")({
  server: {
    handlers: {
      GET: async () => {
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
      POST: async () => {
        const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
        const { processQueuedEmails } = await import("@/lib/ticket-email.server");
        const result = await processQueuedEmails(sb);
        return Response.json({ ok: true, ...result });
      },
    },
  },
});
