import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, Loader2, LogOut, ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getMyRoles } from "@/fns/admin.functions";
import { festQuery } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { FestMark } from "@/components/site-chrome";

export function useMyRoles() {
  const fn = useServerFn(getMyRoles);
  return useQuery({ queryKey: ["my-roles"], queryFn: () => fn() });
}

export function StaffShell({ need, children }: { need: ("admin" | "volunteer")[]; children: React.ReactNode }) {
  const roles = useMyRoles();
  const fest = useQuery(festQuery)?.data?.settings;
  const qc = useQueryClient();
  const nav = useNavigate();
  const isAdmin = roles.data?.roles.includes("admin");

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    nav({ to: isAdmin ? "/admin-login" : "/auth", replace: true });
  }

  const allowed = roles.data?.roles.some((r) => need.includes(r));
  const links = [
    ...(isAdmin
      ? [
          { to: "/admin", label: "Dashboard" },
          { to: "/admin/payments", label: "Payments" },
          { to: "/admin/registrations", label: "Registrations" },
          { to: "/admin/events", label: "Events" },
          { to: "/admin/pages", label: "Pages" },
          { to: "/admin/settings", label: "Settings" },
        ]
      : []),
    { to: "/scan", label: "Scanner" },
  ] as const;

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-40 border-b border-border bg-background/95">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4">
          <Link to={isAdmin ? "/admin" : "/scan"} aria-label={isAdmin ? "Admin dashboard" : "Staff scanner"}><FestMark name={fest?.fest_name ?? "Staff"} logo={fest?.logo_url} /></Link>
          <span className="hidden border-l border-border pl-3 text-sm font-semibold lg:block">{isAdmin ? "Administration" : "Staff"}</span>
          <nav className="-mx-2 flex flex-1 gap-1 overflow-x-auto px-2 text-sm">
            {links.map((l) => (
              <Link key={l.to} to={l.to} activeOptions={{ exact: true }} className="shrink-0 rounded-md">
                {({ isActive }) => (
                  <span className={"block rounded-md px-3 py-1.5 " + (isActive ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:text-foreground")}>
                    {l.label}
                  </span>
                )}
              </Link>
            ))}
          </nav>
          <span className="hidden text-xs text-muted-foreground md:block">{roles.data?.email}</span>
          <Button asChild size="icon" variant="ghost"><Link to="/" aria-label="Student site" title="Student site"><ArrowUpRight /></Link></Button>
          <Button size="sm" variant="ghost" onClick={signOut} aria-label="Sign out"><LogOut /></Button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        {roles.isLoading ? (
          <div className="grid min-h-[50vh] place-items-center"><Loader2 className="h-8 w-8 animate-spin text-coral" /></div>
        ) : !allowed ? (
          <div className="mx-auto max-w-md py-20 text-center">
            <ShieldAlert className="mx-auto h-10 w-10 text-warning" />
            <h1 className="mt-4 text-2xl font-bold">No access</h1>
            <p className="mt-2 text-sm text-muted-foreground">Your account ({roles.data?.email}) doesn't have the required role. Ask an admin to grant you access.</p>
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  );
}
