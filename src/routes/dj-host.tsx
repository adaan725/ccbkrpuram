import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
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

export const Route = createFileRoute("/dj-host")({
  loader: ({ context }) => context.queryClient.ensureQueryData(djHostsQuery),
  head: () => ({
    meta: [
      { title: "DJ, Band & Special Guests — Cambridge@INARA 2026" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content: "Discover the DJ Night, Live Band, and celebrity guest headliners at Cambridge@INARA 2026.",
      },
      { property: "og:title", content: "DJ, Band & Special Guests — Cambridge@INARA 2026" },
      {
        property: "og:description",
        content: "Discover the DJ Night, Live Band, and celebrity guest headliners at Cambridge@INARA 2026.",
      },
    ],
  }),
  component: DjHostHubPage,
});

function DjHostHubPage() {
  const { data: acts } = useSuspenseQuery(djHostsQuery);
  const [selectedSlug, setSelectedSlug] = useState<string>(() => acts[0]?.slug || "dj");

  const act = acts.find((a) => a.slug === selectedSlug) || acts[0];
  const theme = getCategoryTheme(act?.category || "DJ");

  const eyebrow = act?.inside_eyebrow || "";
  const heading = act?.inside_heading || act?.heading || act?.name || "";
  const intro = act?.inside_intro || act?.description || "";
  const blocks = act?.story_blocks || [];

  if (!act) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-5xl px-4 py-20 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-muted/40 text-3xl">🎧</div>
          <h1 className="home-heading mt-4 text-2xl font-bold">Lineup & Showcase</h1>
          <p className="mt-2 text-sm text-muted-foreground">No acts have been published yet. Please check back soon!</p>
          <Button asChild variant="outline" className="mt-6"><Link to="/">Back to Home</Link></Button>
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-12">
        {/* Act Switcher Header Pills */}
        {acts.length > 1 && (
          <div className="mb-8 flex flex-wrap gap-2 border-b border-border pb-4">
            {acts.map((a) => {
              const aTheme = getCategoryTheme(a.category);
              const isActive = (act?.slug || "") === a.slug;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedSlug(a.slug)}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                    isActive
                      ? `${aTheme.badgeClass} ring-1 ring-primary/40 shadow-sm`
                      : "border border-border bg-card/60 text-muted-foreground hover:text-foreground hover:bg-card"
                  }`}
                >
                  <span>{aTheme.icon}</span>
                  <span>{a.name || a.category}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Native Hero Header Box */}
        <div className="border-b border-border pb-8">
          {eyebrow && (
            <p className="home-eyebrow text-cyan-400 flex items-center gap-2">
              <Radio className="h-4 w-4 animate-pulse text-cyan-400" />
              <span>{eyebrow}</span>
            </p>
          )}
          {heading && (
            <h1 className="home-heading mt-3 text-4xl sm:text-5xl font-extrabold text-foreground flex items-center gap-3 flex-wrap">
              <span>{heading}</span>
              <span className={theme.accentText}>{theme.icon}</span>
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
                <span>{theme.icon}</span> {act.badge}
              </span>
            )}
            {act?.performance_date && (
              <span className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1 text-xs font-medium text-foreground">
                <CalendarDays className="h-3.5 w-3.5 text-primary" /> {act.performance_date}
              </span>
            )}
            {act?.performance_time && (
              <span className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1 text-xs font-medium text-foreground">
                🕒 {act.performance_time}
              </span>
            )}
            {act?.stage_venue && (
              <span className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1 text-xs font-medium text-foreground">
                <MapPin className="h-3.5 w-3.5 text-primary" /> {act.stage_venue}
              </span>
            )}
            {act?.social_url && (
              <a
                href={act.social_url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-lg border border-pink-500/40 bg-pink-500/10 px-3 py-1 text-xs font-semibold text-pink-300 hover:bg-pink-500/20 transition-colors"
              >
                <Instagram className="h-3.5 w-3.5" /> Follow Artist <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {/* Featured Card Image Header (if present) */}
        {(act?.display_card_photo_url || act?.card_photo_url) && (
          <div className={`mt-8 overflow-hidden rounded-2xl border ${theme.accentBorder} bg-card/60 shadow-lg`}>
            <img
              src={act.display_card_photo_url || act.card_photo_url}
              alt={act.name}
              className="max-h-[500px] w-full object-cover"
            />
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-border bg-card">
              <div>
                <p className={`text-xs uppercase font-bold tracking-wider ${theme.accentText}`}>Headline Act</p>
                <h3 className="text-lg font-bold text-foreground">{act.name}</h3>
              </div>
              <span className="text-xs text-muted-foreground">{act.performance_date} · {act.stage_venue}</span>
            </div>
          </div>
        )}

        {/* Visual Story & Photo Feed */}
        <div className="mt-12 space-y-10">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Sparkles className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-foreground">Performance Photos & Stories</h2>
            <span className="text-xs text-muted-foreground ml-auto">{blocks.length} Moment{blocks.length === 1 ? "" : "s"}</span>
          </div>

          {blocks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card/40 p-12 text-center max-w-lg mx-auto">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
                <span className="text-2xl">{theme.icon}</span>
              </div>
              <h3 className="mt-4 text-lg font-bold text-foreground">Photos Dropping Soon</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Concert moments and exclusive stage captures will be updated here. Stay tuned!
              </p>
            </div>
          ) : (
            <div className="space-y-12">
              {blocks.map((b, idx) => (
                <article
                  key={b.id || idx}
                  className="overflow-hidden rounded-2xl border border-border bg-card/70 shadow-[0_0_20px_rgba(0,0,0,0.3)] transition-colors hover:border-primary/40"
                >
                  {/* Photo Display */}
                  {b.display_photo_url || b.photo_url ? (
                    <div className="relative overflow-hidden bg-black/40">
                      <img
                        src={b.display_photo_url || b.photo_url}
                        alt={`Moment #${idx + 1}`}
                        className="w-full object-cover max-h-[700px] transition-transform duration-300 hover:scale-[1.01]"
                        loading="lazy"
                      />
                    </div>
                  ) : null}

                  {/* Optional Description Box (only rendered if text exists!) */}
                  {b.description && b.description.trim() ? (
                    <div className="border-t border-border/80 bg-gradient-to-r from-card via-card/95 to-primary/10 p-5 sm:p-6">
                      <div className="flex items-start gap-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-primary/30 bg-primary/10 text-xs font-bold text-primary">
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
        <div className="mt-16 rounded-2xl border border-border bg-card/60 p-8 text-center">
          <h3 className="text-2xl font-extrabold text-foreground">Experience INARA 2026 Live</h3>
          <p className="mt-2 text-sm text-muted-foreground max-w-lg mx-auto">
            Join the festival, compete across cultural and technical competitions, and celebrate with music.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="bg-primary text-primary-foreground">
              <Link to="/events">
                <Ticket className="mr-1.5 h-4 w-4" /> Register For Events
              </Link>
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
