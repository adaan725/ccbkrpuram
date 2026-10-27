import { useSuspenseQuery } from "@tanstack/react-query";
import { festQuery } from "@/lib/queries";
import { pageText } from "@/lib/page-content";
import { PageImage } from "@/components/page-image";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Loader2, SearchCheck } from "lucide-react";
import { lookupRegistration } from "@/fns/public.functions";
import { PublicLayout } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/lookup")({
  loader: ({ context }) => context.queryClient.ensureQueryData(festQuery),
  head: () => ({
    meta: [
      { title: "Find my registration — Cambridge@INARA" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Recover your private registration link to check payment status and download your ticket." },
      { property: "og:title", content: "Find my fest registration" },
      { property: "og:description", content: "Check payment status and download your QR ticket." },
    ],
  }),
  component: Lookup,
});

function Lookup() {
  const { data } = useSuspenseQuery(festQuery);
  const content = data.settings.page_content;
  const nav = useNavigate();
  const lookup = useServerFn(lookupRegistration);
  const [f, setF] = useState({ ref: "", email: "", mobile: "" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const { token } = await lookup({ data: f });
      nav({ to: "/r/$token", params: { token } });
    } catch (e) {
      const m = e instanceof Error ? e.message : "Lookup failed";
      setErr(m.startsWith("[") ? "Please check the details you entered" : m);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-16">
        <PageImage content={content} page="lookup" />
        <SearchCheck className="h-10 w-10 text-coral" />
        <h1 className="mt-4 text-3xl font-bold">{pageText(content, "lookup", "title", "Find my registration")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{pageText(content, "lookup", "intro", "Enter all three details exactly as registered. For your privacy, all must match. A new private link is issued and older links stop working.")}</p>
        <form onSubmit={go} className="mt-8 space-y-4 rounded-2xl border border-border bg-card p-6">
          <div className="space-y-1.5"><Label htmlFor="ref">Registration ID</Label><Input id="ref" placeholder="REG-XXXXXXXX" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value.toUpperCase() })} /></div>
          <div className="space-y-1.5"><Label htmlFor="email">Email</Label><Input id="email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="mobile">Mobile number</Label><Input id="mobile" inputMode="tel" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} /></div>
          {err && <p className="text-sm text-destructive">{err}</p>}
          <Button type="submit" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />}Open my registration</Button>
        </form>
      </div>
    </PublicLayout>
  );
}
