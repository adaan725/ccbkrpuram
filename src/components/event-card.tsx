import { Link } from "@tanstack/react-router";
import { Users, ArrowRight, AlertCircle } from "lucide-react";
import { feeLabel, participantLabel } from "@/lib/fees";
import { CATEGORY_LABEL, type FestEvent } from "@/lib/queries";

export function EventCard({ event, index = 0 }: { event: FestEvent; index?: number }) {
  return (
    <Link
      to="/events/$slug"
      params={{ slug: event.slug }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-card transition-all hover:-translate-y-1 hover:border-primary/60 animate-rise"
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
    >
      <div className="flex items-center justify-between">
        <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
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
      <span className="mt-4 flex items-center gap-1 text-sm font-semibold text-primary">
        {event.registration_open ? "Register" : "View details"}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
