import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { FestMark } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";
import { festQuery } from "@/lib/queries";

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { data } = useQuery(festQuery);
  const settings = data?.settings;
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-20 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to="/admin-login" className="flex items-center gap-3">
            <FestMark name={settings?.fest_name ?? "INARA"} logo={settings?.logo_url} />
            <span className="flex items-center gap-2 border-l border-border pl-3 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-primary" />Administration</span>
          </Link>
          <Button asChild variant="ghost" size="sm"><Link to="/">Student site<ArrowUpRight /></Link></Button>
        </div>
      </header>
      <main className="flex flex-1 flex-col justify-center">{children}</main>
      <footer className="border-t border-border px-4 py-5 text-center text-xs text-muted-foreground">{settings?.fest_name ?? "INARA"} · Administration</footer>
    </div>
  );
}