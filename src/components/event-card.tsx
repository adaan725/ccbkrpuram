import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { CATEGORY_LABEL, type FestEvent } from "@/lib/queries";
import { getEventImage } from "@/lib/event-images";

export function EventCard({ event, index = 0 }: { event: FestEvent; index?: number }) {
  const image = event.image_url || getEventImage(event.slug);

  return (
    <Link
      to="/events/$slug"
      params={{ slug: event.slug }}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card p-5 shadow-card transition-colors hover:border-primary/50 animate-rise"
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
    >
      {image && (
        <div className="-mx-5 -mt-5 mb-5 aspect-[16/10] overflow-hidden bg-muted">
          <img src={image} alt="" width={512} height={512} loading="lazy" className="h-full w-full object-cover" />
        </div>
      )}
      <span className="self-start rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-accent-foreground">
        {CATEGORY_LABEL[event.category] ?? event.category}
      </span>
      <h2 className="mt-4 text-xl font-bold">{event.name}</h2>
      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{event.description}</p>
      <span className="mt-auto flex items-center gap-1 pt-4 text-sm font-semibold text-primary">
        View event <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
