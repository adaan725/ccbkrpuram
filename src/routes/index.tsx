import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CalendarDays, MapPin, Ticket, ShieldCheck, QrCode } from "lucide-react";
import hero from "@/assets/hero.jpg";
import { festQuery, CATEGORY_LABEL } from "@/lib/queries";
import { PublicLayout } from "@/components/site-chrome";
import { EventCard } from "@/components/event-card";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(festQuery),
  head: () => ({
    meta: [
      { title: "College Fest — Register for events & get your QR ticket" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Cultural, art, management, technical and sports events. Register online, pay by UPI and get a QR entry ticket." },
      { property: "og:title", content: "College Fest — Register now" },
      { property: "og:description", content: "Register for 17 events, pay via UPI and receive a verified QR ticket." },
    ],
  }),
  component: Home,
});

function Home() {
  const { data } = useSuspenseQuery(festQuery);
  const s = data.settings;
  const cats = Object.keys(CATEGORY_LABEL);
  return (
    <PublicLayout>
      <section className="relative isolate -mt-16 min-h-[92vh] overflow-hidden pt-16">
        <img src={hero} alt="" width={1920} height={1088} className="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-hero-fade" />
        <div className="absolute left-1/2 top-1/3 -z-10 h-96 w-96 -translate-x-1/2 rounded-full bg-primary/30 blur-3xl animate-glow" />
        <div className="mx-auto flex min-h-[80vh] max-w-6xl flex-col justify-end px-4 pb-16">
          <p className="animate-rise text-sm font-semibold uppercase tracking-[0.3em] text-primary">{s.college_name} presents</p>
          <h1 className="mt-4 animate-rise text-5xl font-extrabold leading-[0.95] sm:text-7xl md:text-8xl" style={{ animationDelay: "80ms" }}>
            {s.fest_name}
          </h1>
          <p className="mt-4 max-w-xl animate-rise text-lg text-foreground/80 sm:text-xl" style={{ animationDelay: "160ms" }}>{s.tagline}</p>
          <div className="mt-6 flex flex-wrap gap-3 animate-rise text-sm" style={{ animationDelay: "220ms" }}>
            <span className="flex items-center gap-2 rounded-full border border-border bg-background/60 px-4 py-2 backdrop-blur"><CalendarDays className="h-4 w-4 text-primary" />{s.event_dates}</span>
            <span className="flex items-center gap-2 rounded-full border border-border bg-background/60 px-4 py-2 backdrop-blur"><MapPin className="h-4 w-4 text-primary" />{s.venue}</span>
          </div>
          <div className="mt-8 flex flex-wrap gap-3 animate-rise" style={{ animationDelay: "280ms" }}>
            <Button asChild variant="hero" size="lg"><Link to="/events">Register now</Link></Button>
            <Button asChild variant="outline" size="lg" className="rounded-full bg-background/40 backdrop-blur"><Link to="/lookup">Check my status</Link></Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: Ticket, t: "Register & pay", d: "Pick your event, add your team and pay the exact fee by UPI." },
            { icon: ShieldCheck, t: "Get verified", d: "Organisers check every payment by hand before approving." },
            { icon: QrCode, t: "Walk in", d: "Show your QR ticket at the gate. One scan, one entry." },
          ].map((x, i) => (
            <div key={x.t} className="rounded-2xl border border-border bg-card p-6">
              <span className="font-display text-sm text-muted-foreground">0{i + 1}</span>
              <x.icon className="mt-3 h-6 w-6 text-primary" />
              <h3 className="mt-3 text-lg font-bold">{x.t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{x.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold sm:text-4xl">{data.events.length} events. <span className="text-spotlight">Pick your stage.</span></h2>
            <p className="mt-2 text-muted-foreground">{cats.map((c) => CATEGORY_LABEL[c]).join(" · ")}</p>
          </div>
          <Button asChild variant="outline"><Link to="/events">Browse all</Link></Button>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.events.slice(0, 6).map((e, i) => <EventCard key={e.id} event={e} index={i} />)}
        </div>
      </section>
    </PublicLayout>
  );
}
