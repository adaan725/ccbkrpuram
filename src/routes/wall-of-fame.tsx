import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search, Trophy, Building2, Users, Gift, Sparkles, Award } from "lucide-react";
import { PublicLayout } from "@/components/site-chrome";
import { wallOfFameQuery } from "@/lib/queries";
import { getPositionBadgeStyle, type Winner } from "@/lib/winners";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/wall-of-fame")({
  loader: ({ context }) => context.queryClient.ensureQueryData(wallOfFameQuery),
  head: () => ({
    meta: [
      { title: "Wall of Fame — Cambridge@INARA 2026" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content: "Celebrating the champions, event winners, and top performers of Cambridge@INARA 2026.",
      },
      { property: "og:title", content: "Wall of Fame — Cambridge@INARA 2026" },
      {
        property: "og:description",
        content: "Celebrating the champions, event winners, and top performers of Cambridge@INARA 2026.",
      },
    ],
  }),
  component: WallOfFame,
});

function WallOfFame() {
  const { data: winners } = useSuspenseQuery(wallOfFameQuery);
  const [search, setSearch] = useState("");

  const filteredWinners = useMemo(() => {
    if (!search.trim()) return winners;
    const term = search.toLowerCase();
    return winners.filter(
      (w) =>
        w.winner_name.toLowerCase().includes(term) ||
        w.event_name.toLowerCase().includes(term) ||
        w.position.toLowerCase().includes(term) ||
        (w.college_name && w.college_name.toLowerCase().includes(term)) ||
        (w.team_members && w.team_members.toLowerCase().includes(term)) ||
        (w.prize && w.prize.toLowerCase().includes(term))
    );
  }, [winners, search]);

  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-12">
        {/* Hero Section */}
        <div className="text-center sm:text-left">
          <p className="flex items-center justify-center sm:justify-start gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <Sparkles className="h-4 w-4 text-amber-400" />
            Cambridge@INARA 2026 · Hall of Champions
          </p>
          <h1 className="mt-2 text-4xl font-extrabold sm:text-5xl font-display text-foreground flex items-center justify-center sm:justify-start gap-3 flex-wrap">
            <span>Wall of Fame</span>
            <span className="text-amber-400">🏆</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-muted-foreground leading-relaxed">
            Honoring the extraordinary talent, teamwork, and triumphant spirits of our event winners and achievers.
          </p>
        </div>

        {/* Live Search and Stats Bar */}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-6">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by winner, event, college..."
              className="pl-9 bg-card border-border"
            />
          </div>
          <p className="text-xs text-muted-foreground sm:text-right">
            Showing <span className="font-semibold text-foreground">{filteredWinners.length}</span>{" "}
            champion{filteredWinners.length === 1 ? "" : "s"}
          </p>
        </div>

        {/* Unified Gallery Grid */}
        {filteredWinners.length === 0 ? (
          <div className="mt-16 rounded-2xl border border-dashed border-border p-12 text-center bg-card/40 max-w-lg mx-auto">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-500/10 text-amber-400">
              <Trophy className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-foreground">
              {search ? "No matching winners found" : "Results in the making!"}
            </h3>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              {search
                ? "Try searching with a different name, college, or event."
                : "Judges and coordinators are compiling event scores. The official champions will be revealed right here soon!"}
            </p>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredWinners.map((winner, idx) => (
              <WinnerCard key={winner.id} winner={winner as Winner} index={idx} />
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}

function WinnerCard({ winner, index }: { winner: Winner; index: number }) {
  const badge = getPositionBadgeStyle(winner.position);
  const photo = (winner as unknown as { display_photo_url?: string }).display_photo_url || winner.photo_url;

  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-xl border bg-card p-5 shadow-card transition-all hover:translate-y-[-2px] animate-rise ${badge.cardBorder}`}
      style={{ animationDelay: `${Math.min(index, 12) * 50}ms` }}
    >
      {/* Photo on top (matches 16:10 aspect ratio of Event cards) */}
      <div className="-mx-5 -mt-5 mb-4 aspect-[16/10] overflow-hidden bg-muted relative">
        {photo ? (
          <img
            src={photo}
            alt={winner.winner_name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-card to-muted p-4 text-center">
            <span className="text-4xl select-none mb-1">{badge.icon}</span>
            <span className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
              {winner.event_name}
            </span>
          </div>
        )}
      </div>

      {/* Event Name Tag & Position Badge */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="rounded-full bg-accent/80 px-2.5 py-1 text-[11px] font-semibold tracking-wider text-accent-foreground uppercase truncate max-w-[12rem]">
          {winner.event_name}
        </span>
        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs ${badge.badgeClass}`}>
          <span>{badge.icon}</span> {winner.position}
        </span>
      </div>

      {/* Winner Name */}
      <h3 className="mt-3 text-xl font-bold text-foreground font-display leading-snug">
        {winner.winner_name}
      </h3>

      {/* Team Members if applicable */}
      {winner.team_members && (
        <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
          <Users className="h-3.5 w-3.5 shrink-0 text-coral mt-0.5" />
          <span className="line-clamp-2">
            <span className="font-medium text-foreground/80">Team:</span> {winner.team_members}
          </span>
        </p>
      )}

      {/* College / Institution */}
      {winner.college_name && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-coral" />
          <span className="truncate">{winner.college_name}</span>
        </p>
      )}

      {/* Prize / Award */}
      {winner.prize && (
        <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300">
          <Gift className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span className="truncate">{winner.prize}</span>
        </div>
      )}

      {/* Description / Performance highlights */}
      {winner.description && (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground border-t border-border/60 pt-3 italic line-clamp-3">
          "{winner.description}"
        </p>
      )}
    </article>
  );
}
