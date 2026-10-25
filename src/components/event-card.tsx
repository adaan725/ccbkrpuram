import { Link } from "@tanstack/react-router";
import { Users, ArrowRight, AlertCircle, UserRound, ScrollText } from "lucide-react";
import { feeLabel, participantLabel } from "@/lib/fees";
import { CATEGORY_LABEL, type FestEvent } from "@/lib/queries";
import { getEventImage } from "@/lib/event-images";

export function EventCard({ event, index = 0 }: { event: FestEvent; index?: number }) {
  return (
    <Link
      to="/events/$slug"
      params={{ slug: event.slug }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-card transition-all hover:-translate-y-1 hover:border-primary/60 animate-rise"
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
    >
      {getEventImage(event.slug) && (
        <div className="-mx-5 -mt-5 mb-5 aspect-[16/10] overflow-hidden bg-muted">
          <img src={getEventImage(event.slug)} alt={`${event.name} event illustration`} width={512} height={512} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" />
        </div>
      )}
      <div className="flex items-center justify-between">
        <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-secondary-foreground">
          {CATEGORY_LABEL[event.category]}
        </span>
        {!event.registration_open ? (
          <span className="text-xs font-semibold text-destructive">Closed</span>
        ) : event.needs_confirmation ? (
          <span className="flex items-center gap-1 text-xs text-warning"><AlertCircle className="h-3 w-3" />Subject to confirmation</span>
        ) : null}
      </div>
      <h3 className="mt-4 text-xl font-bold">{event.name}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{event.description}</p>
      {event.coordinator_name && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <UserRound className="h-3.5 w-3.5 shrink-0 text-coral" />
          <span className="font-medium text-foreground/80">{event.coordinator_name}</span>
          {event.coordinator_contact && <span>· {event.coordinator_contact}</span>}
        </p>
      )}
      {event.rules && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
          <ScrollText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-coral" />
          <span className="line-clamp-2">{event.rules}</span>
        </p>
      )}
      <div className="mt-5 flex items-end justify-between">
        <div>
          <p className="font-display text-2xl font-bold text-spotlight">{feeLabel(event).split(" ")[0]}</p>
          <p className="text-xs text-muted-foreground">{feeLabel(event).split(" ").slice(1).join(" ")}</p>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Users className="h-3.5 w-3.5" />
          {participantLabel(event)}
        </p>
      </div>
      <span className="mt-4 flex items-center gap-1 text-sm font-semibold text-coral">
        {event.registration_open ? "Register" : "View details"}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
