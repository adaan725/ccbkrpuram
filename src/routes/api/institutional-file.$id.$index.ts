import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { entrySchema } from "@/lib/institutional-sections";

export const Route = createFileRoute("/api/institutional-file/$id/$index")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const id = z.string().uuid().safeParse(params.id);
        if (!id.success || !/^[0-5]$/.test(params.index)) return new Response(null, { status: 404 });

        const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
        const { data, error } = await sb.from("institutional_content").select("published")
          .eq("id", id.data).not("published", "is", null).maybeSingle();
        if (error) return new Response(null, { status: 503 });
        const entry = entrySchema.safeParse(data?.published);
        const file = entry.success ? entry.data.attachments[Number(params.index)] : undefined;
        if (!file) return new Response(null, { status: 404 });

        const download = new URL(request.url).searchParams.has("download");
        const { data: signed } = await sb.storage.from("institutional-content").createSignedUrl(
          file.path, 60, download ? { download: file.name } : undefined,
        );
        if (!signed) return new Response(null, { status: 503 });
        return new Response(null, { status: 302, headers: { Location: signed.signedUrl, "Cache-Control": "no-store" } });
      },
    },
  },
});
