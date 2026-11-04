import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FestMark } from "@/components/site-chrome";
import type { FestSettings } from "@/lib/queries";
import logoAsset from "@/assets/inara_logo.png.asset.json";

const sections = [
  ["Home", "home"], ["DJ Night", "dj-night"], ["Live Band", "live-band"], ["About the Fest", "about"], ["Core Committee", "core-committee"], ["Contact", "contact"],
] as const;

export function HomepageHeader({ settings }: { settings: FestSettings }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-3 px-5">
        <Link to="/" aria-label="INARA homepage" className="select-none"><FestMark name="INARA 2026" logo={settings.logo_url || logoAsset.url} /></Link>
        <nav aria-label="Homepage navigation" className="hidden items-center gap-5 text-xs font-medium lg:flex">
          {sections.map(([label, id]) => <a key={id} href={`#${id}`} className="text-muted-foreground transition-colors hover:text-primary">{label}</a>)}
          <Link to="/wall-of-fame" className="text-muted-foreground transition-colors hover:text-primary font-medium">Wall of Fame</Link>
          <Link to="/lookup" className="text-muted-foreground transition-colors hover:text-primary font-medium">My registration</Link>
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="hero" size="sm"><Link to="/events">Register Now <ArrowUpRight className="h-4 w-4" /></Link></Button>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} aria-controls="homepage-mobile-menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</Button>
        </div>
      </div>
      {open && <nav id="homepage-mobile-menu" aria-label="Mobile navigation" className="border-t border-border bg-background px-5 py-5 lg:hidden">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 text-sm">
          {sections.map(([label, id]) => <a key={id} href={`#${id}`} onClick={() => setOpen(false)} className="py-1 text-muted-foreground hover:text-primary">{label}</a>)}
          <Link to="/wall-of-fame" onClick={() => setOpen(false)} className="py-1 text-muted-foreground hover:text-primary">Wall of Fame 🏆</Link>
          <Link to="/lookup" onClick={() => setOpen(false)}>My registration</Link>
          <Button asChild variant="hero"><Link to="/events">Register Now <ArrowUpRight className="h-4 w-4" /></Link></Button>
        </div>
      </nav>}
    </header>
  );
}

export function HomepageFooter({ settings }: { settings: FestSettings }) {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <FestMark name="INARA 2026" logo={settings.logo_url || logoAsset.url} />
          <p className="mt-5 font-display text-lg font-bold">POWER TO CREATE</p>
          <p className="mt-2 text-sm text-muted-foreground">{settings.college_name}</p>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Explore INARA</h3>
          <ul className="mt-5 space-y-3 text-sm text-muted-foreground">
            <li><a href="#about">About the Fest</a></li>
            <li><a href="#core-committee">Core Committee</a></li>
            <li><Link to="/dj">DJ Night 🎧</Link></li>
            <li><Link to="/band">Live Band 🎸</Link></li>
            <li><Link to="/guest">Special Guests ✨</Link></li>
            <li><Link to="/events">All events & registration</Link></li>
            <li><Link to="/wall-of-fame">Wall of Fame 🏆</Link></li>
            <li><Link to="/lookup">My registration</Link></li>
            <li><Link to="/help">Rules & help</Link></li>
            <li><a href="#contact">Contact</a></li>
          </ul>
        </div>
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 border-t border-border px-5 py-6 text-xs text-muted-foreground">
        <p>© 2026 INARA · {settings.college_name}</p><p>Creativity. Culture. Competition.</p>
      </div>
    </footer>
  );
}