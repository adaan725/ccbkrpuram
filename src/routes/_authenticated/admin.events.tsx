import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { ExternalLink, Link2, Loader2, Pencil, Plus, RefreshCcw, Unlink, Trash2, Undo2 } from "lucide-react";
import { StaffShell } from "@/components/staff-shell";
import { festQuery, CATEGORY_LABEL, type FestEvent } from "@/lib/queries";
import { updateEvent, getEventSheets, createEventSheet, linkEventSheet, unlinkEventSheet, backfillEventSheet } from "@/fns/admin.functions";
import { createEvent, getAdminEvents, removeEvent } from "@/fns/admin.functions";
import { AdminImageInput } from "@/components/admin-image-input";
import { feeLabel, participantLabel } from "@/lib/fees";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/admin/events")({
  head: () => ({ meta: [{ title: "Manage events — Cambridge@INARA Admin" }, { name: "description", content: "Manage events — Admin management and review." }, { property: "og:title", content: "Manage events — Cambridge@INARA Admin" }, { property: "og:description", content: "Manage events — Admin management and review." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <StaffShell need={["admin"]}>
      <EventsAdmin />
    </StaffShell>
  ),
});

function EventsAdmin() {
  const q = useQuery({ queryKey: ["admin-events"], queryFn: () => getAdminEvents() });
  const qc = useQueryClient();
  const remove = useServerFn(removeEvent);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState("");
  const sheetsQ = useQuery({ queryKey: ["event-sheets"], queryFn: getEventSheets });
  const [edit, setEdit] = useState<FestEvent | null>(null);
  const [linkFor, setLinkFor] = useState<FestEvent | null>(null);
  const sheetMap = new Map((sheetsQ.data ?? []).map((s) => [s.id, (s.google_sheet_id as string | null) ?? null]));
  if (q.isLoading) return <Loader2 className="mx-auto mt-16 h-8 w-8 animate-spin text-coral" />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3"><h1 className="text-3xl font-bold">Events</h1><Button onClick={() => setAdding(true)}><Plus />Add event</Button></div>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-muted text-left text-xs text-muted-foreground"><tr>{["Event", "Category", "Fee", "Team size", "Capacity", "Status", "Google Sheet", ""].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody>
            {(q.data ?? []).map((e) => (
              <tr key={e.id} className="border-t border-border">
                <td className="px-3 py-2 font-medium">{e.name}</td>
                <td className="px-3 py-2">{CATEGORY_LABEL[e.category]}</td>
                <td className="px-3 py-2">{feeLabel(e)}</td>
                <td className="px-3 py-2">{participantLabel(e)}</td>
                <td className="px-3 py-2">{e.capacity ?? "∞"}</td>
                <td className="px-3 py-2">{e.removed_at ? <span className="text-muted-foreground">Removed</span> : e.registration_open ? <span className="text-success">Open</span> : <span className="text-destructive">Closed</span>}</td>
                <td className="px-3 py-2"><SheetCell ev={e} sheetId={sheetMap.get(e.id) ?? null} onLink={setLinkFor} /></td>
                <td className="px-3 py-2"><div className="flex gap-1"><Button size="sm" variant="ghost" onClick={() => setEdit(e)} disabled={!!e.removed_at}><Pencil />Edit</Button><Button size="sm" variant="ghost" disabled={busyId === e.id} onClick={async () => {
                  if (!window.confirm(e.removed_at ? `Restore ${e.name}? Registrations stay closed until you reopen them.` : `Remove ${e.name} from the website? Existing registrations, tickets and sheets will be kept.`)) return;
                  setBusyId(e.id); try { await remove({ data: { id: e.id, restore: !!e.removed_at } }); await Promise.all([qc.invalidateQueries({ queryKey: ["admin-events"] }), qc.invalidateQueries({ queryKey: ["fest"] })]); toast.success(e.removed_at ? "Event restored" : "Event removed"); } catch (err) { toast.error(err instanceof Error ? err.message : "Action failed"); } finally { setBusyId(""); }
                }}>{e.removed_at ? <Undo2 /> : <Trash2 />}{e.removed_at ? "Restore" : "Remove"}</Button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && <EditDialog ev={edit} onClose={() => setEdit(null)} />}
      {adding && <EditDialog onClose={() => setAdding(false)} />}
      {linkFor && <LinkSheetDialog ev={linkFor} onClose={() => setLinkFor(null)} />}
    </div>
  );
}

function EditDialog({ ev, onClose }: { ev?: FestEvent; onClose: () => void }) {
  const save = useServerFn(updateEvent);
  const add = useServerFn(createEvent);
  const qc = useQueryClient();
  const [f, setF] = useState(ev ?? { id: "", slug: "", name: "", category: "CULTURAL" as FestEvent["category"], description: "", instructions: "", min_participants: 1, max_participants: 1, fee_amount: 0, fee_unit: "PER_PERSON" as "PER_PERSON" | "PER_TEAM", registration_open: true, requires_gender: false, needs_confirmation: false, multi_day: false, capacity: null as number | null, coordinator_name: "", coordinator_contact: "", rules: "", image_url: "" });
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      await (ev ? save : add)({
        data: {
          id: f.id, slug: f.slug, category: f.category, image_url: f.image_url, name: f.name, description: f.description, instructions: f.instructions,
          min_participants: Number(f.min_participants), max_participants: Number(f.max_participants),
          fee_amount: Number(f.fee_amount), fee_unit: f.fee_unit, registration_open: f.registration_open,
          requires_gender: f.requires_gender, needs_confirmation: f.needs_confirmation, multi_day: f.multi_day,
          capacity: f.capacity ? Number(f.capacity) : null,
          coordinator_name: f.coordinator_name ?? "", coordinator_contact: f.coordinator_contact ?? "",
          rules: f.rules ?? "",
        },
      });
      toast.success("Event saved");
      qc.invalidateQueries({ queryKey: ["fest"] });
      qc.invalidateQueries({ queryKey: ["admin-events"] });
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  const num = (k: "min_participants" | "max_participants" | "fee_amount" | "capacity", label: string) => (
    <div className="space-y-1"><Label className="text-xs">{label}</Label><Input type="number" min={0} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value === "" ? null : Number(e.target.value) })} /></div>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{ev ? `Edit ${ev.name}` : "Add event"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1"><Label className="text-xs">Name</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          {!ev && <div className="space-y-1"><Label htmlFor="event-slug">Event address</Label><Input id="event-slug" placeholder="e.g. photography" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase() })} /></div>}
          <div className="space-y-1"><Label htmlFor="event-category">Category</Label><select id="event-category" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as FestEvent["category"] })}>{Object.entries(CATEGORY_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div>
          <div className="space-y-1"><Label>Event image</Label><AdminImageInput value={f.image_url} onChange={(v) => setF({ ...f, image_url: v })} /></div>
          <div className="space-y-1"><Label className="text-xs">Description</Label><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">Instructions</Label><Textarea value={f.instructions} onChange={(e) => setF({ ...f, instructions: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">Rules &amp; regulations</Label><Textarea rows={4} value={f.rules ?? ""} onChange={(e) => setF({ ...f, rules: e.target.value })} placeholder="One rule per line — shown on the event card and event page" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label className="text-xs">Coordinator name</Label><Input value={f.coordinator_name ?? ""} onChange={(e) => setF({ ...f, coordinator_name: e.target.value })} placeholder="e.g. Ayesha Khan" /></div>
            <div className="space-y-1"><Label className="text-xs">Coordinator contact</Label><Input value={f.coordinator_contact ?? ""} onChange={(e) => setF({ ...f, coordinator_contact: e.target.value })} placeholder="Phone or email" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {num("min_participants", "Min participants")}
            {num("max_participants", "Max participants")}
            {num("fee_amount", "Fee (₹)")}
            <div className="space-y-1"><Label className="text-xs">Fee unit</Label>
              <select className="h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={f.fee_unit} onChange={(e) => setF({ ...f, fee_unit: e.target.value as "PER_PERSON" | "PER_TEAM" })}>
                <option value="PER_PERSON">Per person</option><option value="PER_TEAM">Per team</option>
              </select>
            </div>
            {num("capacity", "Max registrations (blank = unlimited)")}
          </div>
          {([["registration_open", "Registrations open"], ["requires_gender", "Ask for division (Men/Women)"], ["needs_confirmation", "Subject to organiser confirmation"], ["multi_day", "Runs on both days (ticket valid once per day)"]] as const).map(([k, l]) => (
            <label key={k} className="flex items-center justify-between text-sm">{l}<Switch checked={f[k]} onCheckedChange={(v) => setF({ ...f, [k]: v })} /></label>
          ))}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={go} disabled={busy}>{busy && <Loader2 className="animate-spin" />}Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SheetCell({ ev, sheetId, onLink }: { ev: FestEvent; sheetId: string | null; onLink: (ev: FestEvent) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(done);
      qc.invalidateQueries({ queryKey: ["event-sheets"] });
      qc.invalidateQueries({ queryKey: ["fest"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }
  if (busy) return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  if (sheetId) {
    return (
      <div className="flex items-center gap-1">
        <a href={`https://docs.google.com/spreadsheets/d/${sheetId}/edit`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-coral underline"><ExternalLink className="h-3.5 w-3.5" />Open</a>
        <Button size="sm" variant="ghost" title="Copy existing registrations into the sheet" onClick={() => run(() => backfillEventSheet({ data: { id: ev.id } }), "Existing registrations added to the sheet")}><RefreshCcw className="h-3.5 w-3.5" />Backfill</Button>
        <Button size="sm" variant="ghost" onClick={() => run(() => unlinkEventSheet({ data: { id: ev.id } }), "Sheet unlinked")}><Unlink className="h-3.5 w-3.5" />Unlink</Button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <Button size="sm" variant="ghost" onClick={() => run(() => createEventSheet({ data: { id: ev.id } }), "Google Sheet created and linked")}><Plus className="h-3.5 w-3.5" />Create sheet</Button>
      <Button size="sm" variant="ghost" onClick={() => onLink(ev)}><Link2 className="h-3.5 w-3.5" />Link</Button>
    </div>
  );
}

function LinkSheetDialog({ ev, onClose }: { ev: FestEvent; onClose: () => void }) {
  const qc = useQueryClient();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      const r = await linkEventSheet({ data: { id: ev.id, url } });
      toast.success(`Sheet linked — tab "${r.tab}"`);
      qc.invalidateQueries({ queryKey: ["event-sheets"] });
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not link the sheet");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Link a Google Sheet — {ev.name}</DialogTitle></DialogHeader>
        <div className="space-y-2">
          <Label className="text-xs">Sheet link or spreadsheet ID</Label>
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" />
          <p className="text-xs text-muted-foreground">Share the sheet with the connected Google account as Editor. Headers are added to the first tab automatically.</p>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={go} disabled={busy || url.trim().length < 20}>{busy && <Loader2 className="animate-spin" />}Link sheet</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
