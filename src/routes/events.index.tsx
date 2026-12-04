import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { festQuery, CATEGORY_LABEL } from "@/lib/queries";
import { PublicLayout } from "@/components/site-chrome";
import { EventCard } from "@/components/event-card";
import { Input } from "@/components/ui/input";
import { PageImage } from "@/components/page-image";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/events/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(festQuery),
  head: () => ({
    meta: [
      { title: "Event Archive — Cambridge@INARA 2026" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Revisit the cultural, art, management, technical and sports events of INARA 2026." },
      { property: "og:title", content: "INARA 2026 Event Archive" },
      { property: "og:description", content: "Explore event descriptions and images from INARA 2026." },
    ],
  }),
  component: Events,
});

function Events() {
  const { data } = useSuspenseQuery(festQuery);
  const [cat, setCat] = useState<string>("ALL");
  const [q, setQ] = useState("");
  const list = useMemo(
    () =>
      data.events.filter(
        (e) => (cat === "ALL" || e.category === cat) && e.name.toLowerCase().includes(q.trim().toLowerCase()),
      ),
    [data.events, cat, q],
  );
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-12">
        <PageImage content={data.settings.page_content} page="events" />
        <h1 className="text-4xl font-bold sm:text-5xl">Event Archive</h1>
        <p className="mt-2 text-muted-foreground">Look back at the events of INARA 2026, held on 13 and 14 November at Cambridge College.</p>
        <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {["ALL", ...Object.keys(CATEGORY_LABEL)].map((c) => (
              <button
                key={c}
                aria-pressed={cat === c}
                onClick={() => setCat(c)}
                className={cn(
                  "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                  cat === c ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {c === "ALL" ? "All" : CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>
          <div className="relative md:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Search events" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events" className="pl-9" />
          </div>
        </div>
        {list.length === 0 ? (
          <div className="mt-16 rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
            No events match “{q}”. Try another search or category.
          </div>
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((e, i) => <EventCard key={e.id} event={e} index={i} />)}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
