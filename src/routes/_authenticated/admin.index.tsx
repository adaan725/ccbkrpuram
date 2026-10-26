import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { StaffShell } from "@/components/staff-shell";
import { getDashboard } from "@/fns/admin.functions";
import { formatINR } from "@/lib/fees";
import { CATEGORY_LABEL } from "@/lib/queries";
import { AdminCommittee } from "@/components/admin-committee";
import { AdminWhatsappGroups } from "@/components/admin-whatsapp-groups";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [{ title: "Admin dashboard — Cambridge@INARA" }, { name: "description", content: "Admin dashboard — Cambridge@INARA management and review." }, { property: "og:title", content: "Admin dashboard — Cambridge@INARA" }, { property: "og:description", content: "Admin dashboard — Cambridge@INARA management and review." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <StaffShell need={["admin"]}>
      <Dashboard />
    </StaffShell>
  ),
});

function Dashboard() {
  const fn = useServerFn(getDashboard);
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => fn(), refetchInterval: 30_000 });
  if (q.isLoading) return <Loader2 className="mx-auto mt-20 h-8 w-8 animate-spin text-coral" />;
  if (q.error) return <p className="text-destructive">{(q.error as Error).message}</p>;
  const d = q.data;
  if (!d) return null;
  const max = Math.max(1, ...d.byEvent.map((e) => e.count));
  const stats = [
    { k: "Total registrations", v: d.total },
    { k: "Pending payments", v: d.pending, to: "/admin/payments" as const },
    { k: "Approved", v: d.approved },
    { k: "Rejected", v: d.rejected },
    { k: "Verified collection", v: formatINR(d.collection) },
    { k: "Tickets generated", v: d.tickets },
    { k: "Checked in", v: d.checkedIn },
    { k: "Not yet paid", v: d.awaitingPayment },
  ];
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Dashboard</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => {
          const inner = (
            <div className="h-full rounded-2xl border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">{s.k}</p>
              <p className="mt-2 font-display text-3xl font-bold">{s.v}</p>
            </div>
          );
          return s.to ? <Link key={s.k} to={s.to} className="hover:opacity-90">{inner}</Link> : <div key={s.k}>{inner}</div>;
        })}
      </div>
      <AdminCommittee />
      <AdminWhatsappGroups />
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-lg font-bold">Registrations by event</h2>
        <div className="mt-4 space-y-2">
          {d.byEvent.map((e) => (
            <div key={e.name} className="grid grid-cols-[10rem_1fr_4rem] items-center gap-3 text-sm sm:grid-cols-[14rem_1fr_5rem]">
              <span className="truncate">{e.name} <span className="text-xs text-muted-foreground">· {CATEGORY_LABEL[e.category]}</span></span>
              <div className="h-2.5 overflow-hidden rounded-full bg-foreground/40">
                <div className="h-full rounded-full bg-spotlight" style={{ width: `${(e.count / max) * 100}%` }} />
              </div>
              <span className="text-right tabular-nums text-muted-foreground">{e.approved}/{e.count}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">approved / total</p>
      </section>
    </div>
  );
}
