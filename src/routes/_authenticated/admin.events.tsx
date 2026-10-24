import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { ExternalLink, Link2, Loader2, Pencil, Plus, RefreshCcw, Unlink } from "lucide-react";
import { StaffShell } from "@/components/staff-shell";
import { festQuery, CATEGORY_LABEL, type FestEvent } from "@/lib/queries";
import { updateEvent, getEventSheets, createEventSheet, linkEventSheet, unlinkEventSheet, backfillEventSheet } from "@/fns/admin.functions";
import { feeLabel, participantLabel } from "@/lib/fees";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/admin/events")({
  head: () => ({ meta: [{ title: "Manage events — Admin" }, { name: "description", content: "Manage events — Admin management and review." }, { property: "og:title", content: "Manage events — Admin" }, { property: "og:description", content: "Manage events — Admin management and review." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <StaffShell need={["admin"]}>
      <EventsAdmin />
    </StaffShell>
  ),
});

function EventsAdmin() {
  const q = useQuery(festQuery);
  const [edit, setEdit] = useState<FestEvent | null>(null);
  if (q.isLoading) return <Loader2 className="mx-auto mt-16 h-8 w-8 animate-spin text-primary" />;
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Events</h1>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-secondary text-left text-xs text-muted-foreground"><tr>{["Event", "Category", "Fee", "Team size", "Capacity", "Status", ""].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody>
            {q.data!.events.map((e) => (
              <tr key={e.id} className="border-t border-border">
                <td className="px-3 py-2 font-medium">{e.name}</td>
                <td className="px-3 py-2">{CATEGORY_LABEL[e.category]}</td>
                <td className="px-3 py-2">{feeLabel(e)}</td>
                <td className="px-3 py-2">{participantLabel(e)}</td>
                <td className="px-3 py-2">{e.capacity ?? "∞"}</td>
                <td className="px-3 py-2">{e.registration_open ? <span className="text-success">Open</span> : <span className="text-destructive">Closed</span>}</td>
                <td className="px-3 py-2"><Button size="sm" variant="ghost" onClick={() => setEdit(e)}><Pencil />Edit</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && <EditDialog ev={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function EditDialog({ ev, onClose }: { ev: FestEvent; onClose: () => void }) {
  const save = useServerFn(updateEvent);
  const qc = useQueryClient();
  const [f, setF] = useState({ ...ev, capacity: ev.capacity as number | null });
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      await save({
        data: {
          id: f.id, name: f.name, description: f.description, instructions: f.instructions,
          min_participants: Number(f.min_participants), max_participants: Number(f.max_participants),
          fee_amount: Number(f.fee_amount), fee_unit: f.fee_unit, registration_open: f.registration_open,
          requires_gender: f.requires_gender, needs_confirmation: f.needs_confirmation,
          capacity: f.capacity ? Number(f.capacity) : null,
        },
      });
      toast.success("Event saved");
      qc.invalidateQueries({ queryKey: ["fest"] });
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
        <DialogHeader><DialogTitle>Edit {ev.name}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1"><Label className="text-xs">Name</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">Description</Label><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">Instructions</Label><Textarea value={f.instructions} onChange={(e) => setF({ ...f, instructions: e.target.value })} /></div>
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
          {([["registration_open", "Registrations open"], ["requires_gender", "Ask for division (Men/Women)"], ["needs_confirmation", "Subject to organiser confirmation"]] as const).map(([k, l]) => (
            <label key={k} className="flex items-center justify-between text-sm">{l}<Switch checked={f[k]} onCheckedChange={(v) => setF({ ...f, [k]: v })} /></label>
          ))}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={go} disabled={busy}>{busy && <Loader2 className="animate-spin" />}Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
