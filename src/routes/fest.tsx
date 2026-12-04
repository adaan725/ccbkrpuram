import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, CalendarDays, MapPin, Mail, Phone, Sparkles, Users, Flag } from "lucide-react";
import pageBg from "@/assets/inara-background.png.asset.json";
import logoAsset from "@/assets/inara_logo.png.asset.json";
import { pageText } from "@/lib/page-content";
import { festQuery, djHostsQuery } from "@/lib/queries";
import { HomepageHeader, HomepageFooter } from "@/components/homepage-chrome";
import { committeeQuery } from "@/lib/committee-query";
import { CommitteePhoto } from "@/components/committee-photo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/fest")({
  loader: async ({ context }) => {
    const [fest] = await Promise.all([
      context.queryClient.ensureQueryData(festQuery),
      context.queryClient.ensureQueryData(committeeQuery),
      context.queryClient.ensureQueryData(djHostsQuery),
    ]);
    return { image: pageText(fest.settings.page_content, "home", "background", pageBg.url) };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: "Cambridge@INARA 2026 — POWER TO CREATE | Cambridge College" },
      { name: "description", content: "The official INARA 2026 archive from Cambridge College, celebrating the events, performances and winners of 13 and 14 November 2026." },
      { property: "og:title", content: "Cambridge@INARA 2026 — POWER TO CREATE" },
      { property: "og:description", content: "Revisit two days of creativity, culture and competition at Cambridge College on 13 and 14 November 2026." },
      { property: "og:type", content: "website" },
      ...(loaderData?.image.startsWith("https://") ? [{ property: "og:image", content: loaderData.image }, { name: "twitter:image", content: loaderData.image }] : []),
      { property: "og:url", content: "https://ccbkrpuram.in/fest" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#07071B" },
    ],
    links: [{ rel: "canonical", href: "https://ccbkrpuram.in/fest" }],
  }),
  component: FestHome,
});

function FestHome() {
  const { data } = useSuspenseQuery(festQuery);
  const s = data.settings;
  const text = (key: string, fallback: string) => pageText(s.page_content, "home", key, fallback);
  const { data: committee } = useSuspenseQuery(committeeQuery);
  const { data: djHosts } = useSuspenseQuery(djHostsQuery);

  const djActs = djHosts.filter((h) => h.category.toUpperCase() === "DJ");
  const bandActs = djHosts.filter((h) => h.category.toUpperCase() === "BAND" || h.category.toUpperCase().includes("BAND"));
  const guestActs = djHosts.filter(
    (h) =>
      h.category.toUpperCase() === "GUEST" ||
      h.slug === "guest" ||
      h.category.toUpperCase().includes("GUEST") ||
      h.category.toUpperCase() === "HOST",
  );
  const primaryDj = djActs[0];
  const primaryBand = bandActs[0];
  const primaryGuest = guestActs[0];
  const hasValue = (value: string | null | undefined) => Boolean(value?.trim() && !value.includes("["));
  return (
    <div className="inara-home">
      <div className="inara-page-bg" aria-hidden="true"><img src={text("background", pageBg.url)} alt="" width={1920} height={1080} loading="eager" className="h-full w-full object-cover" /></div>
      <HomepageHeader settings={s} />
      <main>
        <section id="home" className="home-hero relative isolate overflow-hidden">
          <div className="home-hero-overlay absolute inset-0 -z-10" />
          <div className="mx-auto flex max-w-6xl flex-col justify-center px-5 py-14 lg:py-16">
            <p className="home-eyebrow text-primary">{s.college_name}</p>
            <img src={s.logo_url || logoAsset.url} alt="Official INARA 2026 logo" width={180} height={180} className="mt-5 h-24 w-24 object-contain sm:h-28 sm:w-28" />
            <h1 className="mt-4 text-5xl font-extrabold sm:text-7xl lg:text-8xl">{text("title", "INARA 2026")}</h1>
            <p className="mt-4 font-display text-lg font-bold text-starlight sm:text-xl">{s.tagline}</p>
            <p className="mt-6 max-w-lg text-xl font-medium leading-relaxed sm:text-2xl">Two days of creativity, culture and competition.</p>
            <p className="mt-4 max-w-md text-sm leading-7 text-muted-foreground">INARA 2026 concluded on 14 November. Revisit the highlights and celebrate the people who made the fest possible.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild variant="hero" size="lg"><Link to="/wall-of-fame">View Wall of Fame <ArrowUpRight className="h-4 w-4" /></Link></Button>
              <Button asChild variant="outline" size="lg"><Link to="/events">Explore Event Highlights <ArrowUpRight className="h-4 w-4" /></Link></Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-5 text-xs font-medium text-muted-foreground">
              <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" />13–14 November 2026</span>
              <span className="flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" />{s.college_name}</span>
            </div>
          </div>
        </section>

        {/* Wall of Fame Spotlight Banner */}
        <section className="border-b border-border bg-gradient-to-r from-amber-500/10 via-card to-amber-500/5 px-5 py-6">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-xl select-none">
                🏆
              </span>
              <div>
                <p className="text-sm font-bold text-foreground">INARA 2026 Wall of Fame</p>
                <p className="text-xs text-muted-foreground">Celebrate our champions, event winners, and top performers</p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm" className="border-amber-500/40 text-amber-300 hover:bg-amber-500/20">
              <Link to="/wall-of-fame">
                View Wall of Fame <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </section>

        {/* DJ Night Spotlight Section (Only rendered if added and published in admin) */}
        {primaryDj && (
          <section id="dj-night" className="home-section border-b border-border bg-gradient-to-r from-cyan-950/20 via-card/50 to-cyan-950/10">
            <div className="home-container">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <p className="home-eyebrow text-primary">DJ Night highlights</p>
                  {primaryDj.heading && (
                    <h2 className="home-heading mt-3 sm:mt-4">{primaryDj.heading}</h2>
                  )}
                  {primaryDj.tagline && (
                    <p className="mt-2 font-display text-base font-bold text-starlight sm:text-lg">
                      {primaryDj.tagline}
                    </p>
                  )}
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Button asChild variant="outline" size="lg" className="border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/20">
                      <Link to="/dj">
                        Explore DJ Night & Photos <ArrowUpRight className="ml-1.5 h-4 w-4" />
                      </Link>
                    </Button>
                    {primaryDj.performance_date && (
                      <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                        <CalendarDays className="h-4 w-4 text-primary" /> {primaryDj.performance_date}
                      </span>
                    )}
                    {primaryDj.stage_venue && (
                      <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                        <MapPin className="h-4 w-4 text-primary" /> {primaryDj.stage_venue}
                      </span>
                    )}
                  </div>
                </div>

                {/* DJ Card / Image */}
                <div className="relative w-full max-w-md shrink-0 overflow-hidden rounded-2xl border border-cyan-500/30 bg-card/60 p-4 shadow-[0_0_25px_rgba(6,182,212,0.1)]">
                  {primaryDj.display_card_photo_url || primaryDj.card_photo_url ? (
                    <img
                      src={primaryDj.display_card_photo_url || primaryDj.card_photo_url}
                      alt={primaryDj.name || "DJ Night"}
                      className="aspect-video w-full rounded-xl object-cover border border-border"
                    />
                  ) : (
                    <div className="grid aspect-video w-full place-items-center rounded-xl border border-dashed border-cyan-500/30 bg-cyan-950/20 text-4xl">
                      🎧
                    </div>
                  )}
                  <div className="mt-3 flex items-center justify-between">
                    {primaryDj.badge && (
                      <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                        {primaryDj.badge}
                      </span>
                    )}
                    {primaryDj.name && (
                      <span className="text-xs text-muted-foreground font-semibold">
                        {primaryDj.name}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Live Band Spotlight Section (Only rendered if added and published in admin) */}
        {primaryBand && (
          <section id="live-band" className="home-section border-b border-border bg-gradient-to-r from-amber-950/20 via-card/50 to-amber-950/10">
            <div className="home-container">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <p className="home-eyebrow text-amber-400">Live Band highlights</p>
                  {primaryBand.heading && (
                    <h2 className="home-heading mt-3 sm:mt-4">{primaryBand.heading}</h2>
                  )}
                  {primaryBand.tagline && (
                    <p className="mt-2 font-display text-base font-bold text-starlight sm:text-lg">
                      {primaryBand.tagline}
                    </p>
                  )}
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Button asChild variant="outline" size="lg" className="border-amber-500/40 text-amber-300 hover:bg-amber-500/20">
                      <Link to="/band">
                        Explore Live Band & Photos <ArrowUpRight className="ml-1.5 h-4 w-4" />
                      </Link>
                    </Button>
                    {primaryBand.performance_date && (
                      <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                        <CalendarDays className="h-4 w-4 text-amber-400" /> {primaryBand.performance_date}
                      </span>
                    )}
                    {primaryBand.stage_venue && (
                      <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                        <MapPin className="h-4 w-4 text-amber-400" /> {primaryBand.stage_venue}
                      </span>
                    )}
                  </div>
                </div>

                {/* Band Card / Image */}
                <div className="relative w-full max-w-md shrink-0 overflow-hidden rounded-2xl border border-amber-500/30 bg-card/60 p-4 shadow-[0_0_25px_rgba(245,158,11,0.1)]">
                  {primaryBand.display_card_photo_url || primaryBand.card_photo_url ? (
                    <img
                      src={primaryBand.display_card_photo_url || primaryBand.card_photo_url}
                      alt={primaryBand.name || "Live Band"}
                      className="aspect-video w-full rounded-xl object-cover border border-border"
                    />
                  ) : (
                    <div className="grid aspect-video w-full place-items-center rounded-xl border border-dashed border-amber-500/30 bg-amber-950/20 text-4xl">
                      🎸
                    </div>
                  )}
                  <div className="mt-3 flex items-center justify-between">
                    {primaryBand.badge && (
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                        {primaryBand.badge}
                      </span>
                    )}
                    {primaryBand.name && (
                      <span className="text-xs text-muted-foreground font-semibold">
                        {primaryBand.name}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Special Guest Spotlight Section (Only rendered if added and published in admin) */}
        {primaryGuest && (
          <section id="special-guest" className="home-section border-b border-border bg-gradient-to-r from-purple-950/20 via-card/50 to-purple-950/10">
            <div className="home-container">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <p className="home-eyebrow text-purple-400">Special Guest highlights</p>
                  {primaryGuest.heading && (
                    <h2 className="home-heading mt-3 sm:mt-4">{primaryGuest.heading}</h2>
                  )}
                  {primaryGuest.tagline && (
                    <p className="mt-2 font-display text-base font-bold text-starlight sm:text-lg">
                      {primaryGuest.tagline}
                    </p>
                  )}
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Button asChild variant="outline" size="lg" className="border-purple-500/40 text-purple-300 hover:bg-purple-500/20">
                      <Link to="/guest">
                        Explore Guest & Photos <ArrowUpRight className="ml-1.5 h-4 w-4" />
                      </Link>
                    </Button>
                    {primaryGuest.performance_date && (
                      <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                        <CalendarDays className="h-4 w-4 text-purple-400" /> {primaryGuest.performance_date}
                      </span>
                    )}
                    {primaryGuest.stage_venue && (
                      <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                        <MapPin className="h-4 w-4 text-purple-400" /> {primaryGuest.stage_venue}
                      </span>
                    )}
                  </div>
                </div>

                {/* Guest Card / Image */}
                <div className="relative w-full max-w-md shrink-0 overflow-hidden rounded-2xl border border-purple-500/30 bg-card/60 p-4 shadow-[0_0_25px_rgba(168,85,247,0.1)]">
                  {primaryGuest.display_card_photo_url || primaryGuest.card_photo_url ? (
                    <img
                      src={primaryGuest.display_card_photo_url || primaryGuest.card_photo_url}
                      alt={primaryGuest.name || "Special Guest"}
                      className="aspect-video w-full rounded-xl object-cover border border-border"
                    />
                  ) : (
                    <div className="grid aspect-video w-full place-items-center rounded-xl border border-dashed border-purple-500/30 bg-purple-950/20 text-4xl">
                      ✨
                    </div>
                  )}
                  <div className="mt-3 flex items-center justify-between">
                    {primaryGuest.badge && (
                      <span className="text-xs font-bold uppercase tracking-wider text-purple-400">
                        {primaryGuest.badge}
                      </span>
                    )}
                    {primaryGuest.name && (
                      <span className="text-xs text-muted-foreground font-semibold">
                        {primaryGuest.name}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        <section id="about" className="home-section border-b border-border">
          <div className="home-container grid gap-8 md:grid-cols-[1fr_1.2fr] md:gap-16">
            <div><p className="home-eyebrow text-primary">01 / About the fest</p><h2 className="home-heading mt-4">{text("about_heading", "More than a fest. A place to create.")}</h2></div>
            <div>
              <p className="whitespace-pre-line text-base leading-8 text-muted-foreground">INARA 2026 brought students together at {s.college_name}, KR Puram, Bengaluru, for two days of cultural, academic and sporting events. Through competitions and live performances, students shared their talents, collaborated and represented their colleges.</p>
              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium"><span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" />Creativity & innovation</span><span className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" />Teamwork & expression</span><span className="flex items-center gap-2"><Flag className="h-4 w-4 text-primary" />Sportsmanship</span></div>
            </div>
          </div>
        </section>

        <section id="core-committee" className="home-section border-y border-border bg-muted/35">
          <div className="home-container">
            <p className="home-eyebrow text-primary">02 / The people behind INARA</p>
            <h2 className="home-heading mt-4">{text("committee_heading", "Core committee")}</h2>
            <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {committee.map((member) => <article key={member.id} className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
                <CommitteePhoto url={member.photo_url} name={member.name} />
                <div className="p-5">
                  <p className="break-words text-xs font-medium text-primary">{member.designation}</p>
                  <h3 className="mt-2 break-words text-lg font-bold">{member.name}</h3>
                  <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span className="min-w-0 whitespace-pre-wrap break-words">{member.contact || "[Contact details]"}</span></p>
                </div>
              </article>)}
            </div>
            {committee.length === 0 && <p className="mt-8 text-muted-foreground">[Core committee to be announced]</p>}
          </div>
        </section>

        <section id="contact" className="home-section scroll-mt-20 border-b border-border">
          <div className="home-container">
            <h2 className="home-heading">Contact</h2>
            <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4 text-sm text-muted-foreground">
              {hasValue(s.contact_email) && (
                <a className="flex min-w-0 items-center gap-2 break-all hover:text-primary" href={`mailto:${s.contact_email}`}>
                  <Mail className="h-4 w-4 shrink-0 text-primary" />{s.contact_email}
                </a>
              )}
              {hasValue(s.contact_phone) && (
                <p className="flex items-center gap-2"><Phone className="h-4 w-4 shrink-0 text-primary" />{s.contact_phone}</p>
              )}
            </div>
          </div>
        </section>

        <section className="home-final border-t border-border">
          <div className="home-container py-16 text-center sm:py-20">
            <h2 className="mx-auto max-w-3xl text-3xl font-extrabold leading-tight sm:text-5xl">INARA 2026 — A Celebration to Remember</h2>
            <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-muted-foreground">
              Two days of creativity, culture, competition and unforgettable experiences. Cambridge College extends its heartfelt gratitude to every participant, faculty member, organiser and guest who contributed to the success of INARA 2026.
            </p>
            <Button asChild variant="hero" size="lg" className="mt-7">
              <Link to="/wall-of-fame">View Wall of Fame <ArrowUpRight className="h-4 w-4" /></Link>
            </Button>
          </div>
        </section>
      </main>
      <HomepageFooter settings={s} />
    </div>
  );
}
