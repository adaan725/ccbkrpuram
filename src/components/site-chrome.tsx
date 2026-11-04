import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, Mail, Phone, MapPin } from "lucide-react";
import { festQuery } from "@/lib/queries";
import { Button } from "@/components/ui/button";

export function FestMark({ name, logo }: { name: string; logo?: string | null | undefined }) {
  if (logo) {
    return (
      <span className="flex items-center">
        <span className="grid h-11 place-items-center rounded-xl bg-ink px-3 py-1.5 ring-1 ring-border">
          <img src={logo} alt={name} className="h-8 w-auto object-contain" />
        </span>
      </span>
    );
  }
  return (
    <span className="flex items-center gap-2">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-spotlight text-primary-foreground">
        <Sparkles className="h-4 w-4" />
      </span>
      <span className="max-w-[9rem] truncate font-display text-lg font-bold sm:max-w-none">{name}</span>
    </span>
  );
}

export function SiteHeader() {
  const { data } = useQuery(festQuery);
  const s = data?.settings;
  return (
    <header className="no-print sticky top-0 z-40 border-b border-border bg-background/95">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
        <Link to="/" className="min-w-0 [&>span>span:last-child]:min-w-0">
          <FestMark name={s?.fest_name ?? "INARA"} logo={s?.logo_url} />
        </Link>
        <nav className="flex shrink-0 items-center gap-1 text-sm">
          <Link to="/" className="rounded-md px-3 py-2 text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground" }}>
            Home
          </Link>
          <Link to="/events" className="hidden rounded-md px-3 py-2 text-muted-foreground hover:text-foreground sm:block" activeProps={{ className: "text-foreground" }}>
            Events
          </Link>
          <Link to="/dj" className="hidden rounded-md px-2.5 py-2 text-muted-foreground hover:text-foreground md:block" activeProps={{ className: "text-foreground font-semibold" }}>
            DJ Night
          </Link>
          <Link to="/band" className="hidden rounded-md px-2.5 py-2 text-muted-foreground hover:text-foreground md:block" activeProps={{ className: "text-foreground font-semibold" }}>
            Live Band
          </Link>
          <Link to="/guest" className="hidden rounded-md px-2.5 py-2 text-muted-foreground hover:text-foreground md:block" activeProps={{ className: "text-foreground font-semibold" }}>
            Guests
          </Link>
          <Link to="/wall-of-fame" className="whitespace-nowrap rounded-md px-2.5 py-2 text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground font-semibold" }}>
            Wall of Fame
          </Link>
          <Link to="/lookup" className="whitespace-nowrap rounded-md px-2 py-2 text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground" }}>
            My registration
          </Link>
          <Button asChild variant="hero" size="sm" className="ml-1 px-4">
            <Link to="/events">Register</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const { data } = useQuery(festQuery);
  const s = data?.settings;
  return (
    <footer className="no-print mt-24 border-t border-border bg-muted">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-3">
        <div className="md:col-span-2">
          <FestMark name={s?.fest_name ?? "INARA"} logo={s?.logo_url} />
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">
            Organised by {s?.organizer}, {s?.college_name}.
          </p>
          <div className="mt-4 space-y-2 text-sm text-muted-foreground">
            <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-coral" />{s?.venue}</p>
            <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-coral" />{s?.contact_email}</p>
            <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-coral" />{s?.contact_phone}</p>
          </div>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Participants</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><Link to="/" className="hover:text-foreground">Home</Link></li>
            <li><Link to="/events" className="hover:text-foreground">All events</Link></li>
            <li><Link to="/dj" className="hover:text-foreground">DJ Night 🎧</Link></li>
            <li><Link to="/band" className="hover:text-foreground">Live Band 🎸</Link></li>
            <li><Link to="/guest" className="hover:text-foreground">Special Guests ✨</Link></li>
            <li><Link to="/wall-of-fame" className="hover:text-foreground">Wall of Fame 🏆</Link></li>
            <li><Link to="/lookup" className="hover:text-foreground">Find my registration</Link></li>
            <li><Link to="/help" className="hover:text-foreground">Rules & FAQs</Link></li>
          </ul>
        </div>
      </div>
      <p className="border-t border-border py-5 text-center text-xs text-muted-foreground">
        Payments are verified manually by organisers. Tickets are issued only after verification.
      </p>
    </footer>
  );
}

export function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
