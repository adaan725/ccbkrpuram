import { useSuspenseQuery } from "@tanstack/react-query";
import { festQuery } from "@/lib/queries";
import { pageText } from "@/lib/page-content";
import { PageImage } from "@/components/page-image";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Loader2, SearchCheck, Layers, ArrowRight, ArrowLeft } from "lucide-react";
import { lookupRegistration, lookupAllRegistrations } from "@/fns/public.functions";
import { PublicLayout } from "@/components/site-chrome";
import { StatusBadge } from "@/components/status-badge";
import { formatINR } from "@/lib/fees";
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

type EventSummary = {
  ref: string;
  status: string;
  amount: number;
  eventName: string;
  category: string;
  token: string;
};

function Lookup() {
  const { data } = useSuspenseQuery(festQuery);
  const content = data.settings.page_content;
  const nav = useNavigate();
  const lookup = useServerFn(lookupRegistration);
  const lookupAll = useServerFn(lookupAllRegistrations);

  const [mode, setMode] = useState<"single" | "all">("single");
  const [f, setF] = useState({ ref: "", email: "", mobile: "" });
  const [fAll, setFAll] = useState({ usn: "", email: "", mobile: "" });
  const [allResults, setAllResults] = useState<EventSummary[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function goSingle(e: React.FormEvent) {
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

  async function goAll(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setAllResults(null);
    setBusy(true);
    try {
      const res = await lookupAll({ data: fAll });
      setAllResults(res.registrations);
    } catch (e) {
      const m = e instanceof Error ? e.message : "Lookup failed";
      setErr(m.startsWith("[") ? "Please check the details you entered" : m);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-lg px-4 py-16">
        <PageImage content={content} page="lookup" />
        <div className="flex items-center gap-3">
          {mode === "all" ? <Layers className="h-10 w-10 text-coral shrink-0" /> : <SearchCheck className="h-10 w-10 text-coral shrink-0" />}
          <div>
            <h1 className="text-3xl font-bold">
              {mode === "all" ? "View all my events" : pageText(content, "lookup", "title", "Find my registration")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === "all"
                ? "Enter your college USN, email, and mobile number to see all events you are registered for."
                : pageText(content, "lookup", "intro", "Enter all three details exactly as registered. A new private link is issued and older links stop working.")}
            </p>
          </div>
        </div>

        {mode === "single" ? (
          <>
            <form onSubmit={goSingle} className="mt-8 space-y-4 rounded-2xl border border-border bg-card p-6">
              <div className="space-y-1.5">
                <Label htmlFor="ref">Registration ID</Label>
                <Input id="ref" placeholder="REG-XXXXXXXX" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value.toUpperCase() })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mobile">Mobile number</Label>
                <Input id="mobile" inputMode="tel" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} />
              </div>
              {err && <p className="text-sm text-destructive">{err}</p>}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy && <Loader2 className="animate-spin" />}Open my registration
              </Button>
            </form>

            <div className="mt-6 rounded-2xl border border-dashed border-border p-5 text-center">
              <p className="text-sm text-muted-foreground">Registered for multiple events or forgot your Registration ID?</p>
              <Button
                type="button"
                variant="outline"
                className="mt-3 w-full"
                onClick={() => {
                  setErr(null);
                  setFAll({ usn: "", email: f.email, mobile: f.mobile });
                  setMode("all");
                }}
              >
                <Layers className="h-4 w-4" />View all my events (using USN)
              </Button>
            </div>
          </>
        ) : (
          <>
            {!allResults ? (
              <form onSubmit={goAll} className="mt-8 space-y-4 rounded-2xl border border-border bg-card p-6">
                <div className="space-y-1.5">
                  <Label htmlFor="usn">College USN / Register Number</Label>
                  <Input id="usn" placeholder="e.g. 1CR21CS001" value={fAll.usn} onChange={(e) => setFAll({ ...fAll, usn: e.target.value.toUpperCase() })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="all-email">Email</Label>
                  <Input id="all-email" type="email" value={fAll.email} onChange={(e) => setFAll({ ...fAll, email: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="all-mobile">Mobile number</Label>
                  <Input id="all-mobile" inputMode="tel" value={fAll.mobile} onChange={(e) => setFAll({ ...fAll, mobile: e.target.value })} />
                </div>
                {err && <p className="text-sm text-destructive">{err}</p>}
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy && <Loader2 className="animate-spin" />}Find my events
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setErr(null);
                    setMode("single");
                  }}
                >
                  <ArrowLeft className="h-4 w-4" />Back to Registration ID lookup
                </Button>
              </form>
            ) : (
              <div className="mt-8 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Found {allResults.length} registered event{allResults.length > 1 ? "s" : ""}:</p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setAllResults(null);
                      setErr(null);
                    }}
                  >
                    Search again
                  </Button>
                </div>
                <div className="space-y-3">
                  {allResults.map((r) => (
                    <div key={r.ref} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{r.eventName}</span>
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="font-mono text-xs text-muted-foreground">ID: {r.ref} · {formatINR(r.amount)}</p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => nav({ to: "/r/$token", params: { token: r.token } })}
                      >
                        Open pass <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setAllResults(null);
                    setErr(null);
                    setMode("single");
                  }}
                >
                  <ArrowLeft className="h-4 w-4" />Back to Registration ID lookup
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </PublicLayout>
  );
}
