import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { StaffShell } from "@/components/staff-shell";
import { StatusBadge } from "@/components/status-badge";
import { listRegistrations } from "@/server/admin.functions";
import { formatINR } from "@/lib/fees";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/registrations")({
  head: () => ({ meta: [{ title: "Registrations — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <StaffShell need={["admin"]}>
      <Regs />
    </StaffShell>
  ),
});

function Regs() {
  const fn = useServerFn(listRegistrations);
  const q = useQuery({ queryKey: ["registrations"], queryFn: () => fn() });
  const [s, setS] = useState("");
  const rows = useMemo(() => {
    const t = s.toLowerCase();
    return (q.data ?? []).filter((r) => !t || [r.ref, r.leader_name, r.usn, r.email, r.team_name ?? "", (r.events as unknown as { name: string }).name].join(" ").toLowerCase().includes(t));
  }, [q.data, s]);

  function exportCsv() {
    const head = ["ref", "event", "name", "college", "usn", "email", "mobile", "team", "participants", "amount", "status", "created_at"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const body = rows.map((r) => [r.ref, (r.events as unknown as { name: string }).name, r.leader_name, r.college, r.usn, r.email, r.mobile, r.team_name, r.participant_count, r.amount, r.status, r.created_at].map(esc).join(","));
    const url = URL.createObjectURL(new Blob([[head.join(","), ...body].join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "registrations.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Registrations</h1>
        <div className="flex gap-2">
          <Input placeholder="Search name, ID, USN, event" value={s} onChange={(e) => setS(e.target.value)} className="w-64" />
          <Button variant="outline" onClick={exportCsv}><Download />CSV</Button>
        </div>
      </div>
      {q.isLoading ? <Loader2 className="mx-auto mt-16 h-8 w-8 animate-spin text-primary" /> : (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full min-w-[800px] text-sm">
            <thead className="bg-secondary text-left text-xs text-muted-foreground"><tr>{["ID", "Event", "Name", "Team", "Amount", "Status", "Created"].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.ref} className="border-t border-border">
                  <td className="px-3 py-2 font-mono text-xs">{r.ref}</td>
                  <td className="px-3 py-2">{(r.events as unknown as { name: string }).name}</td>
                  <td className="px-3 py-2"><p>{r.leader_name}</p><p className="text-xs text-muted-foreground">{r.usn} · {r.email}</p></td>
                  <td className="px-3 py-2">{r.team_name ?? "—"}</td>
                  <td className="px-3 py-2">{formatINR(r.amount)}</td>
                  <td className="px-3 py-2"><StatusBadge status={r.status} /></td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={7} className="p-10 text-center text-muted-foreground">No registrations yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
