import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, CalendarDays, MapPin, Mail, Phone, Mic2, Gamepad2, Trophy, Sparkles, Users, Flag, Heart } from "lucide-react";
import pageBg from "@/assets/inara-background.png.asset.json";
import logoAsset from "@/assets/inara_logo.png.asset.json";
import { pageText, pageFaqs } from "@/lib/page-content";
import { festQuery, djHostsQuery } from "@/lib/queries";
import { HomepageHeader, HomepageFooter } from "@/components/homepage-chrome";
import { committeeQuery } from "@/lib/committee-query";
import { CommitteePhoto } from "@/components/committee-photo";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { getCategoryTheme } from "@/lib/dj-host";

export const Route = createFileRoute("/")({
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
      { name: "description", content: "Meet the core committee behind Cambridge@INARA 2026 at Cambridge College, find organiser contacts and register for the fest." },
      { property: "og:title", content: "Cambridge@INARA 2026 — POWER TO CREATE" },
      { property: "og:description", content: "Celebrate creativity, explore technology and compete beyond boundaries at Cambridge College. Explore events and register for INARA 2026." },
      { property: "og:type", content: "website" },
      ...(loaderData?.image.startsWith("https://") ? [{ property: "og:image", content: loaderData.image }, { name: "twitter:image", content: loaderData.image }] : []),
      { property: "og:url", content: "https://campus-fest-passport.lovable.app/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://campus-fest-passport.lovable.app/" }],
  }),
  component: Home,
});

const faqs = [
  ["How can I register for INARA 2026?", "Choose Register Now to browse the events, select your event, and complete the existing registration form. Keep the private registration link you receive so you can return to your payment status and ticket."],
  ["Can I register for team events?", "Yes. Team events let you enter your team and participant details. Each event page shows its configured minimum and maximum participant limits and fee before you register."],
  ["How do I pay the registration fee?", "Pay the exact fee to the official UPI ID displayed in your registration and payment pages. Use only the payment details shown there."],
  ["How do I upload payment proof?", "Open your private registration page, enter your UPI transaction ID and upload your payment screenshot. Submit it for the existing verification process. You can return to the same page to check its status."],
  ["When will my registration be confirmed?", "Your registration is confirmed after your payment is approved through the existing verification process. Uploading a screenshot does not guarantee approval. If corrections are requested, follow the instructions on your registration page and resubmit."],
  ["How will I receive my QR ticket?", "After approval, your QR ticket appears on your private registration page. If you lose the link, use My registration with your registration ID, email and mobile number to recover access."],
  ["Whom should I contact for help?", "Use the organiser contact details below or the coordinator contact displayed on your event page. The Rules & help page also contains registration and payment guidance."],
];

function Home() {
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
            <p className="home-eyebrow text-primary">{s.college_name} presents</p>
            <img src={s.logo_url || logoAsset.url} alt="Official INARA 2026 logo" width={180} height={180} className="mt-5 h-24 w-24 object-contain sm:h-28 sm:w-28" />
            <h1 className="mt-4 text-5xl font-extrabold sm:text-7xl lg:text-8xl">{text("title", "INARA 2026")}</h1>
            <p className="mt-4 font-display text-lg font-bold text-starlight sm:text-xl">{s.tagline}</p>
            <p className="mt-6 max-w-lg text-xl font-medium leading-relaxed sm:text-2xl">{text("intro", "Celebrate Creativity. Explore Technology. Compete Beyond Boundaries.")}</p>
            <p className="mt-4 max-w-md text-sm leading-7 text-muted-foreground">The annual fest of {s.college_name}. A meeting of culture, ideas and competitive spirit — made for the talent in you.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild variant="hero" size="lg"><Link to="/events">Register Now <ArrowUpRight className="h-4 w-4" /></Link></Button>
              <Button asChild variant="outline" size="lg"><Link to="/events">Explore Events <ArrowUpRight className="h-4 w-4" /></Link></Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-5 text-xs font-medium text-muted-foreground">
              <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" />{s.event_dates}</span>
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
                  {primaryDj.eyebrow && (
                    <p className="home-eyebrow text-primary">{primaryDj.eyebrow}</p>
                  )}
                  {primaryDj.heading && (
                    <h2 className="home-heading mt-3 sm:mt-4">{primaryDj.heading}</h2>
                  )}
                  {primaryDj.tagline && (
                    <p className="mt-2 font-display text-base font-bold text-starlight sm:text-lg">
                      {primaryDj.tagline}
                    </p>
                  )}
                  {primaryDj.description && (
                    <p className="mt-3 text-sm leading-7 text-muted-foreground whitespace-pre-line">
                      {primaryDj.description}
                    </p>
                  )}
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Button asChild variant="outline" size="lg" className="border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/20">
                      <Link to={`/${primaryDj.slug || "dj"}`}>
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
                  {primaryBand.eyebrow && (
                    <p className="home-eyebrow text-amber-400">{primaryBand.eyebrow}</p>
                  )}
                  {primaryBand.heading && (
                    <h2 className="home-heading mt-3 sm:mt-4">{primaryBand.heading}</h2>
                  )}
                  {primaryBand.tagline && (
                    <p className="mt-2 font-display text-base font-bold text-starlight sm:text-lg">
                      {primaryBand.tagline}
                    </p>
                  )}
                  {primaryBand.description && (
                    <p className="mt-3 text-sm leading-7 text-muted-foreground whitespace-pre-line">
                      {primaryBand.description}
                    </p>
                  )}
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Button asChild variant="outline" size="lg" className="border-amber-500/40 text-amber-300 hover:bg-amber-500/20">
                      <Link to={`/${primaryBand.slug || "band"}`}>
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
                  {primaryGuest.eyebrow && (
                    <p className="home-eyebrow text-purple-400">{primaryGuest.eyebrow}</p>
                  )}
                  {primaryGuest.heading && (
                    <h2 className="home-heading mt-3 sm:mt-4">{primaryGuest.heading}</h2>
                  )}
                  {primaryGuest.tagline && (
                    <p className="mt-2 font-display text-base font-bold text-starlight sm:text-lg">
                      {primaryGuest.tagline}
                    </p>
                  )}
                  {primaryGuest.description && (
                    <p className="mt-3 text-sm leading-7 text-muted-foreground whitespace-pre-line">
                      {primaryGuest.description}
                    </p>
                  )}
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Button asChild variant="outline" size="lg" className="border-purple-500/40 text-purple-300 hover:bg-purple-500/20">
                      <Link to={`/${primaryGuest.slug || "guest"}`}>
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
              <p className="whitespace-pre-line text-base leading-8 text-muted-foreground">{text("about", `INARA 2026 is the annual flagship intercollegiate fest of ${s.college_name}, KR Puram, Bengaluru. It serves as a dynamic platform for students to explore, express, and excel through a vibrant blend of academic, cultural, and sports events.

INARA celebrates the spirit of innovation, creativity, and collaboration, providing students an avenue to showcase their talents, challenge their potential, and build lasting memories. With diverse competitions, performances, music concert and interactive sessions, INARA 2026 aims to ignite ideas, inspire excellence, and foster holistic growth among the youth community.`)}</p>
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

        <section className="home-section">
          <div className="home-container grid gap-9 md:grid-cols-[1fr_1.2fr] md:gap-16">
            <div><p className="home-eyebrow text-primary">04 / Make it yours</p><h2 className="home-heading mt-4">{text("features_heading", "Bring your talent. Leave with memories.")}</h2></div>
            <div className="divide-y divide-border">{[{ icon: Mic2, text: "Showcase your talent" }, { icon: Trophy, text: "Compete with other students" }, { icon: Gamepad2, text: "Explore cultural and technical activities" }, { icon: Users, text: "Collaborate with your team" }, { icon: Heart, text: "Celebrate creativity and campus life" }].map((item, i) => <div key={item.text} className="flex items-center gap-4 py-4 first:pt-0"><item.icon className="h-5 w-5 shrink-0 text-primary" /><p className="text-sm font-medium">{text("features", "").split("\n").filter(Boolean)[i] || item.text}</p></div>)}</div>
          </div>
        </section>

        <section id="contact" className="home-section border-y border-border bg-muted/35">
          <div className="home-container"><p className="home-eyebrow text-primary">05 / Save the dates</p><h2 className="home-heading mt-4">{text("contact_heading", "Meet us at INARA.")}</h2>
            <dl className="mt-9 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {[{ icon: CalendarDays, label: "Fest dates", value: s.event_dates }, { icon: MapPin, label: "College", value: s.college_name }, { icon: MapPin, label: "Venue", value: hasValue(s.venue) ? s.venue : "[Venue to be announced]" }, { icon: Mail, label: "Organiser email", value: hasValue(s.contact_email) ? s.contact_email : "[Contact email to be announced]" }, { icon: Phone, label: "Contact phone", value: hasValue(s.contact_phone) ? s.contact_phone : "[Contact number to be announced]" }].map((info) => <div key={info.label} className="min-w-0"><dt className="flex items-center gap-2 text-xs text-muted-foreground"><info.icon className="h-4 w-4 text-primary" />{info.label}</dt><dd className="mt-3 break-words text-sm font-semibold">{info.value}</dd></div>)}
            </dl>
          </div>
        </section>

        <section id="faq" className="home-section">
          <div className="home-container grid gap-8 md:grid-cols-[1fr_1.2fr] md:gap-16"><div><p className="home-eyebrow text-primary">06 / Good to know</p><h2 className="home-heading mt-4">{text("faq_heading", "A few answers. Before you begin.")}</h2><Button asChild variant="link" className="mt-5 px-0"><Link to="/help">Rules & help <ArrowUpRight className="h-4 w-4" /></Link></Button></div>
            <Accordion type="single" collapsible>{pageFaqs(s.page_content, "home", faqs).map(([question, answer], i) => <AccordionItem value={`faq-${i}`} key={question}><AccordionTrigger className="gap-5 py-5 focus-visible:outline-2 focus-visible:outline-ring">{question}</AccordionTrigger><AccordionContent className="pr-6 leading-7 text-muted-foreground">{answer}</AccordionContent></AccordionItem>)}</Accordion>
          </div>
        </section>

        <section className="home-final border-t border-border">
          <div className="home-container py-16 text-center sm:py-20"><p className="home-eyebrow text-primary">Your moment starts here</p><h2 className="mx-auto mt-5 max-w-3xl text-3xl font-extrabold leading-tight sm:text-5xl">{text("closing_heading", "READY TO BE PART OF INARA 2026?")}</h2><p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-muted-foreground">{text("closing", "Bring your talent, team up with your friends, and be part of the celebration.")}</p><Button asChild variant="hero" size="lg" className="mt-7"><Link to="/events">REGISTER NOW <ArrowUpRight className="h-4 w-4" /></Link></Button></div>
        </section>

        {s.home_qr_url && (
          <section className="home-section border-t border-border bg-muted/35">
            <div className="home-container flex flex-col items-center gap-8 text-center sm:flex-row sm:gap-10 sm:text-left">
              <img src={s.home_qr_url} alt="INARA 2026 QR code" width={160} height={160} loading="lazy" className="h-40 w-40 shrink-0 rounded-xl border border-border bg-background object-contain p-2" />
              <div>
                <p className="home-eyebrow text-primary">Scan the code</p>
                <h2 className="home-heading mt-2 text-3xl sm:text-4xl">{hasValue(s.home_qr_caption) ? s.home_qr_caption : "Scan to stay connected with INARA"}</h2>
              </div>
            </div>
          </section>
        )}
      </main>
      <HomepageFooter settings={s} />
    </div>
  );
}