import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, Loader2, MessageCircle, Save } from "lucide-react";
import { toast } from "sonner";
import { getEventWhatsappGroups, updateEventWhatsappGroup } from "@/fns/admin.functions";
import { whatsappInviteSchema } from "@/lib/event-whatsapp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AdminWhatsappGroups() {
  const getGroups = useServerFn(getEventWhatsappGroups);
  const q = useQuery({ queryKey: ["event-whatsapp-groups"], queryFn: () => getGroups() });
  return <section className="space-y-4 border-t border-border pt-6">
    <h2 className="flex items-center gap-2 text-xl font-bold"><MessageCircle className="h-5 w-5 text-primary" />Event WhatsApp groups</h2>
    {q.isLoading && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
    {q.error && <p className="text-sm text-destructive">Could not load WhatsApp groups.</p>}
    <div className="divide-y divide-border">
      {q.data?.map((event) => <GroupRow key={`${event.id}:${event.whatsapp_group_url ?? ""}`} event={event} />)}
    </div>
  </section>;
}

function GroupRow({ event }: { event: { id: string; name: string; whatsapp_group_url: string | null } }) {
  const [url, setUrl] = useState(event.whatsapp_group_url ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = useServerFn(updateEventWhatsappGroup);
  const qc = useQueryClient();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = whatsappInviteSchema.safeParse(url);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Invalid invite link");
    setBusy(true); setError("");
    try {
      await save({ data: { id: event.id, url: parsed.data } });
      await qc.invalidateQueries({ queryKey: ["event-whatsapp-groups"] });
      await qc.invalidateQueries({ queryKey: ["reg"] });
      toast.success(`${event.name}: WhatsApp group ${parsed.data ? "saved" : "removed"}`);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save group"); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="grid gap-2 py-4 md:grid-cols-[12rem_1fr_auto] md:items-center">
    <Label htmlFor={`whatsapp-${event.id}`} className="leading-5">{event.name}</Label>
    <Input id={`whatsapp-${event.id}`} type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://chat.whatsapp.com/…" disabled={busy} />
    <div className="flex gap-2">
      {event.whatsapp_group_url && <Button asChild size="icon" variant="outline"><a href={event.whatsapp_group_url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${event.name} WhatsApp group`} title="Open WhatsApp group"><ExternalLink /></a></Button>}
      <Button type="submit" variant="outline" disabled={busy || url.trim() === (event.whatsapp_group_url ?? "")} aria-label={`Save ${event.name} WhatsApp group`}>
        {busy ? <Loader2 className="animate-spin" /> : <Save />}Save
      </Button>
    </div>
    {error && <p className="text-sm text-destructive md:col-span-3">{error}</p>}
  </form>;
}