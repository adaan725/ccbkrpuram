import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowDown, ArrowUpRight, CalendarDays, MapPin, Mail, Phone, Mic2, Palette, Lightbulb, Gamepad2, Trophy, Sparkles, Users, Flag, Heart } from "lucide-react";
import hero from "@/assets/inara-home-stage.jpg";
import logoAsset from "@/assets/inara_logo.png.asset.json";
import { festQuery, CATEGORY_LABEL } from "@/lib/queries";
import { HomepageHeader, HomepageFooter } from "@/components/homepage-chrome";
import { EventCard } from "@/components/event-card";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(festQuery),
  head: () => ({
    meta: [
      { title: "Cambridge@INARA 2026 — POWER TO CREATE | Cambridge College" },
      { name: "description", content: "Discover INARA 2026, the annual fest of Cambridge College. Explore cultural, art, management, technical and sports events and register online." },
      { property: "og:title", content: "Cambridge@INARA 2026 — POWER TO CREATE" },
      { property: "og:description", content: "Celebrate creativity, explore technology and compete beyond boundaries at Cambridge College. Explore events and register for INARA 2026." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://campus-fest-passport.lovable.app/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://campus-fest-passport.lovable.app/" }],
  }),
  component: Home,
});

const categories = [
  { key: "CULTURAL", icon: Mic2, text: "Find your rhythm. Own the stage.", tone: "home-cyan" },
  { key: "ART", icon: Palette, text: "Turn imagination into expression.", tone: "home-lavender" },
  { key: "MANAGEMENT", icon: Lightbulb, text: "Think sharp. Challenge yourself.", tone: "home-cyan" },
  { key: "TECHNICAL", icon: Gamepad2, text: "Create, connect and compete.", tone: "home-lavender" },
  { key: "SPORTS", icon: Trophy, text: "Bring your game. Play your best.", tone: "home-magenta" },
];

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
  const [category, setCategory] = useState("ALL");
  const events = data.events.filter((event) => category === "ALL" || event.category === category);
  const hasValue = (value: string | null | undefined) => Boolean(value?.trim() && !value.includes("["));
  return (
    <div className="inara-home">
      <HomepageHeader settings={s} />
      <main>
        <section id="home" className="home-hero relative isolate overflow-hidden">
          <img src={hero} alt="" width={1920} height={1080} fetchPriority="high" className="absolute inset-0 -z-20 h-full w-full object-cover object-right" />
          <div className="home-hero-overlay absolute inset-0 -z-10" />
          <div className="mx-auto flex max-w-6xl flex-col justify-center px-5 py-14 lg:py-16">
            <p className="home-eyebrow text-primary">{s.college_name} presents</p>
            <img src={s.logo_url || logoAsset.url} alt="Official INARA 2026 logo" width={180} height={180} className="mt-5 h-24 w-24 object-contain sm:h-28 sm:w-28" />
            <h1 className="mt-4 text-5xl font-extrabold sm:text-7xl lg:text-8xl">INARA <span className="text-primary">2026</span></h1>
            <p className="mt-4 font-display text-lg font-bold text-starlight sm:text-xl">POWER TO CREATE</p>
            <p className="mt-6 max-w-lg text-xl font-medium leading-relaxed sm:text-2xl">Celebrate Creativity.<br />Explore Technology.<br />Compete Beyond Boundaries.</p>
            <p className="mt-4 max-w-md text-sm leading-7 text-muted-foreground">The annual fest of {s.college_name}. A meeting of culture, ideas and competitive spirit — made for the talent in you.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild variant="hero" size="lg"><Link to="/events">Register Now <ArrowUpRight className="h-4 w-4" /></Link></Button>
              <Button asChild variant="outline" size="lg"><a href="#featured-events">Explore Events <ArrowDown className="h-4 w-4" /></a></Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-5 text-xs font-medium text-muted-foreground">
              <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" />{s.event_dates}</span>
              <span className="flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" />{s.college_name}</span>
            </div>
          </div>
        </section>

        <section id="about" className="home-section border-b border-border">
          <div className="home-container grid gap-8 md:grid-cols-[1fr_1.2fr] md:gap-16">
            <div><p className="home-eyebrow text-primary">01 / The spirit of INARA</p><h2 className="home-heading mt-4">More than a fest.<br /><span className="text-muted-foreground">A place to create.</span></h2></div>
            <div>
              <p className="text-base leading-8 text-muted-foreground">INARA 2026 is the annual fest of {s.college_name}, bringing together creativity, culture, technology, management, and sports. It is a platform for students to showcase their talents, challenge themselves, collaborate with others, and create unforgettable experiences.</p>
              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium"><span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" />Creativity & innovation</span><span className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" />Teamwork & expression</span><span className="flex items-center gap-2"><Flag className="h-4 w-4 text-primary" />Sportsmanship</span></div>
            </div>
          </div>
        </section>

        <section id="categories" className="home-section">
          <div className="home-container">
            <p className="home-eyebrow text-primary">02 / Find your arena</p><h2 className="home-heading mt-4">Five ways to make your mark.</h2>
            <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {categories.map((cat) => <a href="#featured-events" key={cat.key} onClick={() => setCategory(cat.key)} className={`home-category ${cat.tone} group rounded-lg border border-border bg-card p-5 transition-colors hover:border-primary/60`}>
                <cat.icon className="home-category-icon h-7 w-7" /><h3 className="mt-6 text-base font-bold">{CATEGORY_LABEL[cat.key]} Events</h3><p className="mt-2 min-h-10 text-xs leading-5 text-muted-foreground">{cat.text}</p><span className="mt-5 flex items-center justify-between text-xs font-medium text-primary">Explore events <ArrowUpRight className="h-4 w-4" /></span>
              </a>)}
            </div>
          </div>
        </section>

        <section id="featured-events" className="home-section border-y border-border bg-muted/35">
          <div className="home-container">
            <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="home-eyebrow text-primary">03 / The line-up</p><h2 className="home-heading mt-4">Pick your stage.</h2><p className="mt-3 text-sm text-muted-foreground">Your next challenge starts here.</p></div><Button asChild variant="outline"><Link to="/events">View All Events <ArrowUpRight className="h-4 w-4" /></Link></Button></div>
            <div className="mt-7 flex flex-wrap gap-2" role="group" aria-label="Filter homepage events">
              {["ALL", ...categories.map((cat) => cat.key)].map((key) => <Button key={key} size="sm" variant={category === key ? "default" : "ghost"} aria-pressed={category === key} onClick={() => setCategory(key)}>{key === "ALL" ? "All events" : CATEGORY_LABEL[key]}</Button>)}
            </div>
            <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{events.map((event, i) => <EventCard key={event.id} event={event} index={i} />)}</div>
            {events.length === 0 && <p className="py-12 text-muted-foreground">Events in this category will be announced here.</p>}
          </div>
        </section>

        <section className="home-section">
          <div className="home-container grid gap-9 md:grid-cols-[1fr_1.2fr] md:gap-16">
            <div><p className="home-eyebrow text-primary">04 / Make it yours</p><h2 className="home-heading mt-4">Bring your talent.<br />Leave with memories.</h2></div>
            <div className="divide-y divide-border">{[{ icon: Mic2, text: "Showcase your talent" }, { icon: Trophy, text: "Compete with other students" }, { icon: Gamepad2, text: "Explore cultural and technical activities" }, { icon: Users, text: "Collaborate with your team" }, { icon: Heart, text: "Celebrate creativity and campus life" }].map((item) => <div key={item.text} className="flex items-center gap-4 py-4 first:pt-0"><item.icon className="h-5 w-5 shrink-0 text-primary" /><p className="text-sm font-medium">{item.text}</p></div>)}</div>
          </div>
        </section>

        <section id="contact" className="home-section border-y border-border bg-muted/35">
          <div className="home-container"><p className="home-eyebrow text-primary">05 / Save the dates</p><h2 className="home-heading mt-4">Meet us at INARA.</h2>
            <dl className="mt-9 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {[{ icon: CalendarDays, label: "Fest dates", value: s.event_dates }, { icon: MapPin, label: "College", value: s.college_name }, { icon: MapPin, label: "Venue", value: hasValue(s.venue) ? s.venue : "[Venue to be announced]" }, { icon: Mail, label: "Organiser email", value: hasValue(s.contact_email) ? s.contact_email : "[Contact email to be announced]" }, { icon: Phone, label: "Contact phone", value: hasValue(s.contact_phone) ? s.contact_phone : "[Contact number to be announced]" }].map((info) => <div key={info.label} className="min-w-0"><dt className="flex items-center gap-2 text-xs text-muted-foreground"><info.icon className="h-4 w-4 text-primary" />{info.label}</dt><dd className="mt-3 break-words text-sm font-semibold">{info.value}</dd></div>)}
            </dl>
          </div>
        </section>

        <section id="faq" className="home-section">
          <div className="home-container grid gap-8 md:grid-cols-[1fr_1.2fr] md:gap-16"><div><p className="home-eyebrow text-primary">06 / Good to know</p><h2 className="home-heading mt-4">A few answers.<br />Before you begin.</h2><Button asChild variant="link" className="mt-5 px-0"><Link to="/help">Rules & help <ArrowUpRight className="h-4 w-4" /></Link></Button></div>
            <Accordion type="single" collapsible>{faqs.map(([question, answer], i) => <AccordionItem value={`faq-${i}`} key={question}><AccordionTrigger className="gap-5 py-5 focus-visible:outline-2 focus-visible:outline-ring">{question}</AccordionTrigger><AccordionContent className="pr-6 leading-7 text-muted-foreground">{answer}</AccordionContent></AccordionItem>)}</Accordion>
          </div>
        </section>

        <section className="home-final border-t border-border">
          <div className="home-container py-16 text-center sm:py-20"><p className="home-eyebrow text-primary">Your moment starts here</p><h2 className="mx-auto mt-5 max-w-3xl text-3xl font-extrabold leading-tight sm:text-5xl">READY TO BE PART OF<br />INARA 2026?</h2><p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-muted-foreground">Bring your talent, team up with your friends, and be part of the celebration.</p><Button asChild variant="hero" size="lg" className="mt-7"><Link to="/events">REGISTER NOW <ArrowUpRight className="h-4 w-4" /></Link></Button></div>
        </section>
      </main>
      <HomepageFooter settings={s} />
    </div>
  );
}