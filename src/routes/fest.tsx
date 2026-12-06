import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  CalendarDays,
  Flag,
  Headphones,
  Mail,
  MapPin,
  Music,
  Phone,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import pageBg from "@/assets/inara-background.png.asset.json";
import logoAsset from "@/assets/inara_logo.png.asset.json";
import { pageText } from "@/lib/page-content";
import { festQuery, djHostsQuery } from "@/lib/queries";
import { InstitutionalArchive, institutionalContentQuery } from "@/components/institutional-page";
import { CollegeHeader } from "@/components/college-chrome";
import { HomepageHeader, HomepageFooter } from "@/components/homepage-chrome";
import { committeeQuery } from "@/lib/committee-query";
import { CommitteePhoto } from "@/components/committee-photo";
import { Button } from "@/components/ui/button";

const archiveQuery = institutionalContentQuery("fest");

export const Route = createFileRoute("/fest")({
  loader: async ({ context }) => {
    const [fest] = await Promise.all([
      context.queryClient.ensureQueryData(festQuery),
      context.queryClient.ensureQueryData(committeeQuery),
      context.queryClient.ensureQueryData(djHostsQuery),
      context.queryClient.ensureQueryData(archiveQuery),
    ]);
    return { image: pageText(fest.settings.page_content, "home", "background", pageBg.url) };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: "Cambridge@INARA 2026 — POWER TO CREATE | Cambridge College" },
      {
        name: "description",
        content:
          "The official INARA 2026 archive from Cambridge College, celebrating the events, performances and winners of 13 and 14 November 2026.",
      },
      { property: "og:title", content: "Cambridge@INARA 2026 — POWER TO CREATE" },
      {
        property: "og:description",
        content: "Revisit two days of creativity, culture and competition at Cambridge College on 13 and 14 November 2026.",
      },
      { property: "og:type", content: "website" },
      ...(loaderData?.image.startsWith("https://")
        ? [
            { property: "og:image", content: loaderData.image },
            { name: "twitter:image", content: loaderData.image },
          ]
        : []),
      { property: "og:url", content: "https://ccbkrpuram.in/fest" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#142B45" },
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
  const { data: archive } = useSuspenseQuery(archiveQuery);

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
    <div className="inara-home flex min-h-screen flex-col bg-[#FFFFFF] text-[#252525]">
      <CollegeHeader />
      <HomepageHeader settings={s} />

      <main className="flex-1">
        <section id="home" className="border-b border-[#E5E7EB] bg-[#FFFFFF]">
          <div className="mx-auto flex max-w-[1200px] flex-col justify-center px-5 py-12 sm:px-8 sm:py-16">
            <p className="home-eyebrow text-[#142B45]">{s.college_name}</p>
            <div className="mt-5 inline-flex w-fit items-center justify-center rounded-sm bg-[#142B45] p-3">
              <img
                src={s.logo_url || logoAsset.url}
                alt="Official INARA 2026 logo"
                width={180}
                height={180}
                className="h-20 w-20 object-contain sm:h-24 sm:w-24"
              />
            </div>
            <h1 className="mt-6 text-3xl font-semibold tracking-[-0.02em] text-[#142B45] sm:text-4xl lg:text-5xl">
              {text("title", "INARA 2026")}
            </h1>
            <p className="mt-3 text-base font-semibold tracking-wide text-[#252525] sm:text-lg">{s.tagline}</p>
            <p className="mt-5 max-w-2xl text-lg font-medium leading-relaxed text-[#252525] sm:text-xl">
              Two days of creativity, culture and competition.
            </p>
            <p className="mt-3 max-w-xl text-sm leading-7 text-[#737373]">
              INARA 2026 concluded on 14 November. Revisit the highlights and celebrate the people who made the fest possible.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-sm bg-[#142B45] text-[#FFFFFF] hover:bg-[#142B45]/90">
                <Link to="/wall-of-fame">
                  View Wall of Fame <ArrowUpRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="rounded-sm border-[#E5E7EB] bg-[#FFFFFF] text-[#142B45] hover:border-[#142B45] hover:bg-[#F5F6F7]"
              >
                <Link to="/events">
                  Explore Event Highlights <ArrowUpRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-6 text-xs font-medium text-[#737373]">
              <span className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#142B45]" />
                13–14 November 2026
              </span>
              <span className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#142B45]" />
                {s.college_name}
              </span>
            </div>
          </div>
        </section>

        {/* Wall of Fame Spotlight Banner */}
        <section className="border-b border-[#E5E7EB] bg-[#F5F6F7]">
          <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-5 py-6 sm:flex-row sm:items-center sm:px-8">
            <div className="flex items-center gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-sm border border-[#E5E7EB] bg-[#FFFFFF] text-[#142B45]">
                <Trophy className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#142B45]">INARA 2026 Wall of Fame</p>
                <p className="text-xs text-[#737373]">Celebrate our champions, event winners, and top performers</p>
              </div>
            </div>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="rounded-sm border-[#142B45] bg-[#FFFFFF] text-[#142B45] hover:bg-[#142B45] hover:text-[#FFFFFF]"
            >
              <Link to="/wall-of-fame">
                View Wall of Fame <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </section>

        {/* DJ Night Spotlight Section (Only rendered if added and published in admin) */}
        {primaryDj && (
          <section id="dj-night" className="home-section border-b border-[#E5E7EB] bg-[#FFFFFF]">
            <div className="home-container">
              <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <p className="home-eyebrow">DJ Night highlights</p>
                  {primaryDj.heading && <h2 className="home-heading mt-3 sm:mt-4">{primaryDj.heading}</h2>}
                  {primaryDj.tagline && (
                    <p className="mt-2 text-base font-medium text-[#252525] sm:text-lg">{primaryDj.tagline}</p>
                  )}
                  <div className="mt-6 flex flex-wrap items-center gap-4">
                    <Button
                      asChild
                      variant="outline"
                      size="lg"
                      className="rounded-sm border-[#E5E7EB] bg-[#FFFFFF] text-[#142B45] hover:border-[#142B45] hover:bg-[#F5F6F7]"
                    >
                      <Link to="/dj">
                        Explore DJ Night & Photos <ArrowUpRight className="ml-1.5 h-4 w-4" />
                      </Link>
                    </Button>
                    {primaryDj.performance_date && (
                      <span className="flex items-center gap-2 text-xs font-medium text-[#737373]">
                        <CalendarDays className="h-4 w-4 text-[#142B45]" /> {primaryDj.performance_date}
                      </span>
                    )}
                    {primaryDj.stage_venue && (
                      <span className="flex items-center gap-2 text-xs font-medium text-[#737373]">
                        <MapPin className="h-4 w-4 text-[#142B45]" /> {primaryDj.stage_venue}
                      </span>
                    )}
                  </div>
                </div>

                <div className="w-full max-w-md shrink-0 overflow-hidden rounded-sm border border-[#E5E7EB] bg-[#FFFFFF] p-4">
                  {primaryDj.display_card_photo_url || primaryDj.card_photo_url ? (
                    <img
                      src={primaryDj.display_card_photo_url || primaryDj.card_photo_url}
                      alt={primaryDj.name || "DJ Night"}
                      className="aspect-video w-full rounded-sm border border-[#E5E7EB] object-cover"
                    />
                  ) : (
                    <div className="grid aspect-video w-full place-items-center rounded-sm border border-dashed border-[#E5E7EB] bg-[#F5F6F7] text-[#142B45]">
                      <Headphones className="h-8 w-8 stroke-[1.5]" />
                    </div>
                  )}
                  <div className="mt-3 flex items-center justify-between gap-2">
                    {primaryDj.badge && (
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#142B45]">
                        {primaryDj.badge}
                      </span>
                    )}
                    {primaryDj.name && <span className="text-xs font-medium text-[#737373]">{primaryDj.name}</span>}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Live Band Spotlight Section (Only rendered if added and published in admin) */}
        {primaryBand && (
          <section id="live-band" className="home-section border-b border-[#E5E7EB] bg-[#F5F6F7]">
            <div className="home-container">
              <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <p className="home-eyebrow">Live Band highlights</p>
                  {primaryBand.heading && <h2 className="home-heading mt-3 sm:mt-4">{primaryBand.heading}</h2>}
                  {primaryBand.tagline && (
                    <p className="mt-2 text-base font-medium text-[#252525] sm:text-lg">{primaryBand.tagline}</p>
                  )}
                  <div className="mt-6 flex flex-wrap items-center gap-4">
                    <Button
                      asChild
                      variant="outline"
                      size="lg"
                      className="rounded-sm border-[#E5E7EB] bg-[#FFFFFF] text-[#142B45] hover:border-[#142B45] hover:bg-[#FFFFFF]"
                    >
                      <Link to="/band">
                        Explore Live Band & Photos <ArrowUpRight className="ml-1.5 h-4 w-4" />
                      </Link>
                    </Button>
                    {primaryBand.performance_date && (
                      <span className="flex items-center gap-2 text-xs font-medium text-[#737373]">
                        <CalendarDays className="h-4 w-4 text-[#142B45]" /> {primaryBand.performance_date}
                      </span>
                    )}
                    {primaryBand.stage_venue && (
                      <span className="flex items-center gap-2 text-xs font-medium text-[#737373]">
                        <MapPin className="h-4 w-4 text-[#142B45]" /> {primaryBand.stage_venue}
                      </span>
                    )}
                  </div>
                </div>

                <div className="w-full max-w-md shrink-0 overflow-hidden rounded-sm border border-[#E5E7EB] bg-[#FFFFFF] p-4">
                  {primaryBand.display_card_photo_url || primaryBand.card_photo_url ? (
                    <img
                      src={primaryBand.display_card_photo_url || primaryBand.card_photo_url}
                      alt={primaryBand.name || "Live Band"}
                      className="aspect-video w-full rounded-sm border border-[#E5E7EB] object-cover"
                    />
                  ) : (
                    <div className="grid aspect-video w-full place-items-center rounded-sm border border-dashed border-[#E5E7EB] bg-[#F5F6F7] text-[#142B45]">
                      <Music className="h-8 w-8 stroke-[1.5]" />
                    </div>
                  )}
                  <div className="mt-3 flex items-center justify-between gap-2">
                    {primaryBand.badge && (
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#142B45]">
                        {primaryBand.badge}
                      </span>
                    )}
                    {primaryBand.name && <span className="text-xs font-medium text-[#737373]">{primaryBand.name}</span>}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Special Guest Spotlight Section (Only rendered if added and published in admin) */}
        {primaryGuest && (
          <section id="special-guest" className="home-section border-b border-[#E5E7EB] bg-[#FFFFFF]">
            <div className="home-container">
              <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <p className="home-eyebrow">Special Guest highlights</p>
                  {primaryGuest.heading && <h2 className="home-heading mt-3 sm:mt-4">{primaryGuest.heading}</h2>}
                  {primaryGuest.tagline && (
                    <p className="mt-2 text-base font-medium text-[#252525] sm:text-lg">{primaryGuest.tagline}</p>
                  )}
                  <div className="mt-6 flex flex-wrap items-center gap-4">
                    <Button
                      asChild
                      variant="outline"
                      size="lg"
                      className="rounded-sm border-[#E5E7EB] bg-[#FFFFFF] text-[#142B45] hover:border-[#142B45] hover:bg-[#F5F6F7]"
                    >
                      <Link to="/guest">
                        Explore Guest & Photos <ArrowUpRight className="ml-1.5 h-4 w-4" />
                      </Link>
                    </Button>
                    {primaryGuest.performance_date && (
                      <span className="flex items-center gap-2 text-xs font-medium text-[#737373]">
                        <CalendarDays className="h-4 w-4 text-[#142B45]" /> {primaryGuest.performance_date}
                      </span>
                    )}
                    {primaryGuest.stage_venue && (
                      <span className="flex items-center gap-2 text-xs font-medium text-[#737373]">
                        <MapPin className="h-4 w-4 text-[#142B45]" /> {primaryGuest.stage_venue}
                      </span>
                    )}
                  </div>
                </div>

                <div className="w-full max-w-md shrink-0 overflow-hidden rounded-sm border border-[#E5E7EB] bg-[#FFFFFF] p-4">
                  {primaryGuest.display_card_photo_url || primaryGuest.card_photo_url ? (
                    <img
                      src={primaryGuest.display_card_photo_url || primaryGuest.card_photo_url}
                      alt={primaryGuest.name || "Special Guest"}
                      className="aspect-video w-full rounded-sm border border-[#E5E7EB] object-cover"
                    />
                  ) : (
                    <div className="grid aspect-video w-full place-items-center rounded-sm border border-dashed border-[#E5E7EB] bg-[#F5F6F7] text-[#142B45]">
                      <Sparkles className="h-8 w-8 stroke-[1.5]" />
                    </div>
                  )}
                  <div className="mt-3 flex items-center justify-between gap-2">
                    {primaryGuest.badge && (
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#142B45]">
                        {primaryGuest.badge}
                      </span>
                    )}
                    {primaryGuest.name && <span className="text-xs font-medium text-[#737373]">{primaryGuest.name}</span>}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        <section id="about" className="home-section border-b border-[#E5E7EB] bg-[#FFFFFF]">
          <div className="home-container grid gap-8 md:grid-cols-[1fr_1.2fr] md:gap-16">
            <div>
              <p className="home-eyebrow">01 / About the fest</p>
              <h2 className="home-heading mt-3">{text("about_heading", "More than a fest. A place to create.")}</h2>
            </div>
            <div>
              <p className="whitespace-pre-line text-base leading-7 text-[#737373]">
                INARA 2026 brought students together at {s.college_name}, KR Puram, Bengaluru, for two days of cultural, academic and sporting events. Through competitions and live performances, students shared their talents, collaborated and represented their colleges.
              </p>
              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-[#252525]">
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#142B45]" />
                  Creativity & innovation
                </span>
                <span className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#142B45]" />
                  Teamwork & expression
                </span>
                <span className="flex items-center gap-2">
                  <Flag className="h-4 w-4 text-[#142B45]" />
                  Sportsmanship
                </span>
              </div>
            </div>
          </div>
        </section>

        <section id="core-committee" className="home-section border-b border-[#E5E7EB] bg-[#F5F6F7]">
          <div className="home-container">
            <p className="home-eyebrow">02 / The people behind INARA</p>
            <h2 className="home-heading mt-3">{text("committee_heading", "Core committee")}</h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {committee.map((member) => (
                <article key={member.id} className="min-w-0 overflow-hidden rounded-sm border border-[#E5E7EB] bg-[#FFFFFF]">
                  <CommitteePhoto url={member.photo_url} name={member.name} />
                  <div className="p-5">
                    <p className="break-words text-xs font-semibold uppercase tracking-wide text-[#142B45]">
                      {member.designation}
                    </p>
                    <h3 className="mt-2 break-words text-base font-semibold text-[#252525]">{member.name}</h3>
                    <p className="mt-3 flex items-start gap-2 text-sm text-[#737373]">
                      <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#142B45]" />
                      <span className="min-w-0 whitespace-pre-wrap break-words">{member.contact || "[Contact details]"}</span>
                    </p>
                  </div>
                </article>
              ))}
            </div>
            {committee.length === 0 && <p className="mt-8 text-sm text-[#737373]">[Core committee to be announced]</p>}
          </div>
        </section>

        <section id="contact" className="home-section scroll-mt-20 border-b border-[#E5E7EB] bg-[#FFFFFF]">
          <div className="home-container">
            <h2 className="home-heading">Contact</h2>
            <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4 text-sm text-[#737373]">
              {hasValue(s.contact_email) && (
                <a className="flex min-w-0 items-center gap-2 break-all text-[#252525] transition-colors hover:text-[#142B45]" href={`mailto:${s.contact_email}`}>
                  <Mail className="h-4 w-4 shrink-0 text-[#142B45]" />
                  {s.contact_email}
                </a>
              )}
              {hasValue(s.contact_phone) && (
                <p className="flex items-center gap-2 text-[#252525]">
                  <Phone className="h-4 w-4 shrink-0 text-[#142B45]" />
                  {s.contact_phone}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="bg-[#F5F6F7]">
          <div className="home-container py-14 text-center sm:py-16">
            <h2 className="mx-auto max-w-2xl text-2xl font-semibold leading-tight text-[#142B45] sm:text-3xl">
              INARA 2026 — A Celebration to Remember
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[#737373]">
              Two days of creativity, culture, competition and unforgettable experiences. Cambridge College extends its heartfelt gratitude to every participant, faculty member, organiser and guest who contributed to the success of INARA 2026.
            </p>
            <Button asChild size="lg" className="mt-7 rounded-sm bg-[#142B45] text-[#FFFFFF] hover:bg-[#142B45]/90">
              <Link to="/wall-of-fame">
                View Wall of Fame <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </section>
        <section className="home-section border-t border-[#E5E7EB]">
          <div className="home-container">
            <h2 className="home-heading">Fest archive</h2>
            <InstitutionalArchive section="fest" {...archive} />
          </div>
        </section>
      </main>

      <HomepageFooter settings={s} />
    </div>
  );
}
