import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { Download, Loader2, IdCard, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { StaffShell } from "@/components/staff-shell";
import { StatusBadge } from "@/components/status-badge";
import { listRegistrations, getStudentId, createSheetDownload, deleteRegistration } from "@/fns/admin.functions";
import { festQuery } from "@/lib/queries";
import { formatINR } from "@/lib/fees";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/admin/registrations")({
  head: () => ({ meta: [{ title: "Event registration sheets — Cambridge@INARA Admin" }, { name: "description", content: "Event registration sheets — Cambridge@INARA Admin management and review." }, { property: "og:title", content: "Event registration sheets — Cambridge@INARA Admin" }, { property: "og:description", content: "Event registration sheets — Cambridge@INARA Admin management and review." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex" }] }),
  component: () => <StaffShell need={["admin"]}><Regs /></StaffShell>,
});

function Regs() {
  const fn = useServerFn(listRegistrations);
  const openId = useServerFn(getStudentId);
  const sheetLink = useServerFn(createSheetDownload);
  const [exporting, setExporting] = useState<"all" | "one" | null>(null);
  const q = useQuery({ queryKey: ["registrations"], queryFn: () => fn() });
  const fest = useQuery(festQuery);
  const [search, setSearch] = useState("");
  const [eventId, setEventId] = useState("ALL");
  const [preview, setPreview] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const del = useServerFn(deleteRegistration);
  const events = fest.data?.events ?? [];
  const rows = useMemo(() => {
    const text = search.toLowerCase();
    return (q.data ?? []).filter((r) => (eventId === "ALL" || r.event_id === eventId) && (!text || [r.ref, r.leader_name, r.usn, r.email, r.team_name ?? ""].join(" ").toLowerCase().includes(text)));
  }, [q.data, search, eventId]);
  async function exportSheets(all: boolean) {
    setExporting(all ? "all" : "one");
    try {
      const { url } = await sheetLink({ data: { all, eventId, search } });
      window.location.href = url;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not download the sheet");
    } finally {
      setExporting(null);
    }
  }
  async function remove(ref: string, name: string) {
    if (!window.confirm(`Delete registration ${ref} (${name})? This also removes its payment proof and ticket and cannot be undone.`)) return;
    setDeleting(ref);
    try { await del({ data: { ref } }); toast.success(`Deleted ${ref}`); await q.refetch(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Could not delete registration"); }
    finally { setDeleting(null); }
  }
  async function viewId(ref: string) {
    setOpening(ref);
    try { setPreview(await openId({ data: { ref } })); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Could not open student ID"); }
    finally { setOpening(null); }
  }
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-bold">Event registration sheets</h1>
      <Button variant="outline" disabled={!q.data || !events.length || exporting !== null} onClick={() => exportSheets(true)}>{exporting === "all" ? <Loader2 className="animate-spin" /> : <Download />}All event sheets</Button>
    </div>
    <div role="tablist" aria-label="Event sheets" className="flex gap-2 overflow-x-auto border-b border-border pb-3">
      {[{ id: "ALL", name: "All events" }, ...events].map((event) => <Button role="tab" aria-selected={eventId === event.id} key={event.id} variant={eventId === event.id ? "default" : "outline"} className="shrink-0" onClick={() => setEventId(event.id)}>{event.name} <span className="text-xs">({(q.data ?? []).filter((r) => event.id === "ALL" || r.event_id === event.id).length})</span></Button>)}
    </div>
    <div className="flex flex-wrap justify-between gap-3">
      <Input aria-label="Search registrations" placeholder="Search name, ID, USN" value={search} onChange={(e) => setSearch(e.target.value)} className="w-full sm:w-72" />
      <Button variant="outline" disabled={!q.data || !events.length || exporting !== null} onClick={() => exportSheets(false)}>{exporting === "one" ? <Loader2 className="animate-spin" /> : <Download />}Download sheet</Button>
    </div>
    {q.isLoading || fest.isLoading ? <Loader2 className="mx-auto mt-16 h-8 w-8 animate-spin text-coral" /> : q.error || fest.error ? <p className="text-destructive">Could not load registration sheets. Please refresh.</p> : <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[850px] text-sm">
        <thead className="bg-muted text-left text-xs text-muted-foreground"><tr>{["ID", "Event", "Name", "Team", "Amount", "Status", "Student ID", "Created", ""].map((h, i) => <th key={i} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.ref} className="border-t border-border">
          <td className="px-3 py-2 font-mono text-xs">{r.ref}</td><td className="px-3 py-2">{events.find((e) => e.id === r.event_id)?.name}</td>
          <td className="px-3 py-2"><p>{r.leader_name}</p><p className="text-xs text-muted-foreground">{r.usn} · {r.email}</p></td>
          <td className="px-3 py-2">{r.team_name ?? "—"}</td><td className="px-3 py-2">{formatINR(r.amount)}</td><td className="px-3 py-2"><StatusBadge status={r.status} /></td>
          <td className="px-3 py-2">{r.student_id_uploaded ? <Button variant="outline" size="sm" disabled={opening === r.ref} onClick={() => viewId(r.ref)}>{opening === r.ref ? <Loader2 className="animate-spin" /> : <IdCard />}View ID</Button> : "Not uploaded"}</td>
          <td className="px-3 py-2 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</td>
          <td className="px-3 py-2"><Button variant="destructive" size="sm" aria-label={`Delete ${r.ref}`} disabled={deleting === r.ref} onClick={() => remove(r.ref, r.leader_name)}>{deleting === r.ref ? <Loader2 className="animate-spin" /> : <Trash2 />}Delete</Button></td>
        </tr>)}{rows.length === 0 && <tr><td colSpan={9} className="p-10 text-center text-muted-foreground">No registrations in this sheet.</td></tr>}</tbody>
      </table>
    </div>}
    <Dialog open={Boolean(preview)} onOpenChange={(open) => { if (!open) setPreview(null); }}><DialogContent><DialogHeader><DialogTitle>Student ID</DialogTitle></DialogHeader>{preview && <img src={preview} alt="Student ID" className="max-h-[70vh] w-full object-contain" />}</DialogContent></Dialog>
  </div>;
}
