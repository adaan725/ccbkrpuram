import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ScanLine, ShieldCheck } from "lucide-react";
import { festQuery } from "@/lib/queries";
import { FestMark } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/organisers")({
  head: () => ({
    meta: [
      { title: "Organisers — Cambridge@INARA" },
      { property: "og:title", content: "Organisers — Cambridge@INARA" },
      { property: "og:description", content: "Dedicated sign-in area for INARA fest organisers, admins and staff volunteers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Dedicated sign-in area for INARA fest organisers, admins and staff volunteers." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Organisers,
});

function Organisers() {
  const { data } = useQuery(festQuery);
  const s = data?.settings;
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-20 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <span className="flex items-center gap-3">
            <FestMark name={s?.fest_name ?? "INARA"} logo={s?.logo_url} />
            <span className="flex items-center gap-2 border-l border-border pl-3 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4 text-primary" />Organisers
            </span>
          </span>
          <Button asChild variant="ghost" size="sm">
            <Link to="/">Student site <ArrowUpRight /></Link>
          </Button>
        </div>
      </header>
      <main className="flex flex-1 flex-col justify-center">
        <div className="mx-auto w-full max-w-3xl px-4 py-16">
          <h1 className="text-3xl font-bold sm:text-4xl">Organiser area</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            This area is for fest organisers only — it is not part of the student site. Students don't need an account; registration and payments happen without signing in.
          </p>
          <div className="mt-9 grid gap-5 sm:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
              <ShieldCheck className="h-9 w-9 text-coral" />
              <h2 className="mt-4 text-xl font-bold">Admin sign in</h2>
              <p className="mt-2 text-sm text-muted-foreground">Dashboard, registrations, payments, events, committee and settings. Use the admin ID given to you.</p>
              <Button asChild variant="hero" className="mt-6 w-full">
                <Link to="/admin-login">Go to admin login <ArrowUpRight className="h-4 w-4" /></Link>
              </Button>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
              <ScanLine className="h-9 w-9 text-coral" />
              <h2 className="mt-4 text-xl font-bold">Staff sign in</h2>
              <p className="mt-2 text-sm text-muted-foreground">Ticket scanner for gate volunteers. Use the staff ID and password given by your organiser.</p>
              <Button asChild variant="hero" className="mt-6 w-full">
                <Link to="/auth">Go to staff login <ArrowUpRight className="h-4 w-4" /></Link>
              </Button>
            </div>
          </div>
          <p className="mt-8 text-xs text-muted-foreground">Keep this address private — student pages don't show a link to it. Signed in already? Open the <Link to="/admin" className="text-coral underline">admin dashboard</Link> or the <Link to="/scan" className="text-coral underline">scanner</Link> directly.</p>
        </div>
      </main>
      <footer className="border-t border-border px-4 py-5 text-center text-xs text-muted-foreground">{s?.fest_name ?? "INARA"} · Organisers</footer>
    </div>
  );
}
