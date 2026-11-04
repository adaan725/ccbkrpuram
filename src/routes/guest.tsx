import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  ExternalLink,
  Headphones,
  Instagram,
  MapPin,
  Music,
  Radio,
  Sparkles,
  Ticket,
} from "lucide-react";
import { PublicLayout } from "@/components/site-chrome";
import { djHostsQuery } from "@/lib/queries";
import { getCategoryTheme } from "@/lib/dj-host";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/guest")({
  loader: ({ context }) => context.queryClient.ensureQueryData(djHostsQuery),
  head: () => ({
    meta: [
      { title: "Special Guests & Celebrities — Cambridge@INARA 2026" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content: "Discover special guests and celebrity appearances at Cambridge@INARA 2026.",
      },
      { property: "og:title", content: "Special Guests & Celebrities — Cambridge@INARA 2026" },
      {
        property: "og:description",
        content: "Discover special guests and celebrity appearances at Cambridge@INARA 2026.",
      },
    ],
  }),
  component: GuestPage,
});

function GuestPage() {
  const { data: acts } = useSuspenseQuery(djHostsQuery);

  // Find the primary Guest act
  const act =
    acts.find(
      (a) =>
        a.category.toUpperCase() === "GUEST" ||
        a.slug === "guest" ||
        a.category.toUpperCase().includes("GUEST") ||
        a.category.toUpperCase() === "HOST",
    ) ||
    acts.find((a) => a.category.toUpperCase() !== "DJ" && a.category.toUpperCase() !== "BAND");
  const theme = getCategoryTheme(act?.category || "GUEST");

  const eyebrow = act?.inside_eyebrow || "";
  const heading = act?.inside_heading || act?.heading || act?.name || "";
  const intro = act?.inside_intro || act?.description || "";
  const blocks = act?.story_blocks || [];

  if (!act) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-5xl px-4 py-20 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-muted/40 text-3xl">✨</div>
          <h1 className="home-heading mt-4 text-2xl font-bold">Special Guest</h1>
          <p className="mt-2 text-sm text-muted-foreground">Details have not been published yet. Please check back soon!</p>
          <Button asChild variant="outline" className="mt-6"><Link to="/">Back to Home</Link></Button>
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-12">
        {/* Native Hero Header Box */}
        <div className="border-b border-border pb-8">
          {eyebrow && (
            <p className="home-eyebrow text-purple-400 flex items-center gap-2">
              <Radio className="h-4 w-4 animate-pulse text-purple-400" />
              <span>{eyebrow}</span>
            </p>
          )}
          {heading && (
            <h1 className="home-heading mt-3 text-4xl sm:text-5xl font-extrabold text-foreground flex items-center gap-3 flex-wrap">
              <span>{heading}</span>
              <span className="text-purple-400">✨</span>
            </h1>
          )}
          {act.tagline && (
            <p className="mt-2 font-display text-lg font-bold text-starlight sm:text-xl">
              {act.tagline}
            </p>
          )}
          {intro && (
            <p className="mt-4 max-w-3xl text-sm sm:text-base leading-relaxed text-muted-foreground whitespace-pre-line">
              {intro}
            </p>
          )}

          {/* Badges & Meta Row */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {act.badge && (
              <span className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold ${theme.badgeClass}`}>
                <Sparkles className="h-3.5 w-3.5" /> {act.badge}
              </span>
            )}
            {act.performance_date && (
              <span className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1 text-xs font-medium text-foreground">
                <CalendarDays className="h-3.5 w-3.5 text-purple-400" /> {act.performance_date}
              </span>
            )}
            {act?.performance_time && (
              <span className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1 text-xs font-medium text-foreground">
                🕒 {act.performance_time}
              </span>
            )}
            {act?.stage_venue && (
              <span className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1 text-xs font-medium text-foreground">
                <MapPin className="h-3.5 w-3.5 text-purple-400" /> {act.stage_venue}
              </span>
            )}
            {act?.social_url && (
              <a
                href={act.social_url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-lg border border-purple-500/40 bg-purple-500/10 px-3 py-1 text-xs font-semibold text-purple-300 hover:bg-purple-500/20 transition-colors"
              >
                <Instagram className="h-3.5 w-3.5" /> Follow Guest <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {/* Quick Nav Switcher */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-6">
          <div className="flex items-center gap-2 flex-wrap">
            <Button asChild variant="outline" size="sm" className="border-border text-xs gap-1.5 hover:border-cyan-400">
              <Link to="/dj">
                <Headphones className="h-3.5 w-3.5 text-cyan-400" /> Explore DJ Night 🎧
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="border-border text-xs gap-1.5 hover:border-amber-400">
              <Link to="/band">
                <Music className="h-3.5 w-3.5 text-amber-400" /> Explore Live Band 🎸
              </Link>
            </Button>
            <span className="rounded-lg bg-purple-500/15 border border-purple-500/40 px-3 py-1.5 text-xs font-bold text-purple-300 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" /> Special Guests
            </span>
          </div>
          <Button asChild size="sm" className="bg-primary text-primary-foreground gap-1.5 text-xs">
            <Link to="/events">
              <Ticket className="h-3.5 w-3.5" /> Register for INARA Events
            </Link>
          </Button>
        </div>

        {/* Featured Card Image Header (if present) */}
        {(act?.display_card_photo_url || act?.card_photo_url) && (
          <div className="mt-8 overflow-hidden rounded-2xl border border-purple-500/30 bg-card/60 shadow-[0_0_30px_rgba(168,85,247,0.1)]">
            <img
              src={act.display_card_photo_url || act.card_photo_url}
              alt={act.name}
              className="max-h-[500px] w-full object-cover"
            />
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-border bg-card">
              <div>
                <p className="text-xs uppercase font-bold tracking-wider text-purple-400">Special Guest</p>
                <h3 className="text-lg font-bold text-foreground">{act.name}</h3>
              </div>
              <span className="text-xs text-muted-foreground">{act.performance_date} · {act.stage_venue}</span>
            </div>
          </div>
        )}

        {/* Visual Story & Photo Feed */}
        <div className="mt-12 space-y-10">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Sparkles className="h-5 w-5 text-purple-400" />
            <h2 className="text-xl font-bold text-foreground">Guest Highlights & Photos</h2>
            <span className="text-xs text-muted-foreground ml-auto">{blocks.length} Moment{blocks.length === 1 ? "" : "s"}</span>
          </div>

          {blocks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card/40 p-12 text-center max-w-lg mx-auto">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-purple-500/10 text-purple-400">
                <Sparkles className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-foreground">Moments Dropping Soon</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Guest introductions, arrival photos, and stage moments will be uploaded here. Stay tuned!
              </p>
            </div>
          ) : (
            <div className="space-y-12">
              {blocks.map((b, idx) => (
                <article
                  key={b.id || idx}
                  className="overflow-hidden rounded-2xl border border-border bg-card/70 shadow-[0_0_20px_rgba(0,0,0,0.3)] transition-colors hover:border-purple-500/40"
                >
                  {/* Photo Display */}
                  {b.display_photo_url || b.photo_url ? (
                    <div className="relative overflow-hidden bg-black/40">
                      <img
                        src={b.display_photo_url || b.photo_url}
                        alt={`Guest moment #${idx + 1}`}
                        className="w-full object-cover max-h-[700px] transition-transform duration-300 hover:scale-[1.01]"
                        loading="lazy"
                      />
                    </div>
                  ) : null}

                  {/* Optional Description Box */}
                  {b.description && b.description.trim() ? (
                    <div className="border-t border-border/80 bg-gradient-to-r from-card via-card/95 to-purple-950/20 p-5 sm:p-6">
                      <div className="flex items-start gap-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-purple-500/30 bg-purple-500/10 text-xs font-bold text-purple-400">
                          #{idx + 1}
                        </span>
                        <p className="text-sm sm:text-base leading-relaxed text-foreground/90 whitespace-pre-line">
                          {b.description}
                        </p>
                      </div>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Bottom CTA */}
        <div className="mt-16 rounded-2xl border border-purple-500/30 bg-gradient-to-r from-purple-950/30 via-card to-purple-950/20 p-8 text-center">
          <h3 className="text-2xl font-extrabold text-foreground">Celebrate with Cambridge@INARA 2026</h3>
          <p className="mt-2 text-sm text-muted-foreground max-w-lg mx-auto">
            Experience star appearances and grand stages at Cambridge@INARA 2026.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="bg-primary text-primary-foreground">
              <Link to="/events">Explore & Register For Events</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/">Back to Homepage</Link>
            </Button>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
