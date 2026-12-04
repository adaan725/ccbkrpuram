import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { festQuery, CATEGORY_LABEL } from "@/lib/queries";
import { PublicLayout } from "@/components/site-chrome";
import { getEventImage } from "@/lib/event-images";

export const Route = createFileRoute("/events/$slug")({
  loader: async ({ context, params }) => {
    const { events } = await context.queryClient.ensureQueryData(festQuery);
    const event = events.find((item) => item.slug === params.slug);
    if (!event) throw redirect({ to: "/events", replace: true, statusCode: 308 });
    return event;
  },
  head: ({ loaderData: event }) => ({
    meta: event
      ? [
          { title: `${event.name} — INARA 2026 Event Archive` },
          { name: "description", content: event.description },
          { property: "og:title", content: `${event.name} — INARA 2026 Event Archive` },
          { property: "og:description", content: event.description },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [],
  }),
  component: EventPage,
});

function EventPage() {
  // Resolve the shared fest query before rendering chrome on the client, too.
  useSuspenseQuery(festQuery);
  const event = Route.useLoaderData();
  const image = event.image_url || getEventImage(event.slug);

  return (
    <PublicLayout>
      <article className="mx-auto max-w-5xl px-4 py-12">
        <Link to="/events" className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
          <ArrowLeft className="h-4 w-4" /> Back to Event Archive
        </Link>
        <div className="mt-8 grid items-start gap-8 md:grid-cols-2">
          <div>
            <p className="home-eyebrow text-primary">{CATEGORY_LABEL[event.category] ?? event.category}</p>
            <h1 className="mt-3 text-4xl font-bold sm:text-5xl">{event.name}</h1>
            {event.description && (
              <p className="mt-5 whitespace-pre-line text-base leading-7 text-muted-foreground">{event.description}</p>
            )}
          </div>
          {image && (
            <img src={image} alt={event.name} className="aspect-[16/10] w-full rounded-xl object-cover shadow-card" />
          )}
        </div>
      </article>
    </PublicLayout>
  );
}
