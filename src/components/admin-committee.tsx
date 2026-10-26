import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Crop, Loader2, Plus, Save, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { committeeQuery } from "@/lib/committee-query";
import type { CommitteeMember } from "@/lib/committee";
import { saveCommitteeMember, removeCommitteeMember, uploadCommitteePhoto } from "@/fns/committee.functions";
import { CommitteePhoto } from "@/components/committee-photo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CommitteePhotoEditor } from "@/components/committee-photo-editor";

export function AdminCommittee() {
  const query = useQuery(committeeQuery);
  const qc = useQueryClient();
  const add = useServerFn(saveCommitteeMember);
  const [busy, setBusy] = useState(false);
  async function addMember() {
    setBusy(true);
    try {
      await add({ data: { name: "[Member name]", designation: "[Designation]", contact: "[Contact details]", sort_order: Math.min(999, Math.max(0, ...(query.data ?? []).map((m) => m.sort_order)) + 1) } });
      await qc.invalidateQueries({ queryKey: committeeQuery.queryKey });
      toast.success("Committee member added");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not add member"); }
    finally { setBusy(false); }
  }
  return <section className="space-y-5 border-t border-border pt-6" aria-label="Edit core committee">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-xl font-bold"><Users className="h-5 w-5 text-primary" />Core committee</h2><Button onClick={addMember} disabled={busy}><Plus />Add member</Button></div>
    {query.isPending && <Loader2 className="animate-spin" />}
    {query.error && <p className="text-destructive">{query.error.message}</p>}
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{query.data?.map((member) => <MemberEditor key={`${member.id}:${member.name}:${member.designation}:${member.contact}:${member.sort_order}`} member={member} />)}</div>
  </section>;
}

function MemberEditor({ member }: { member: CommitteeMember }) {
  const [fields, setFields] = useState({ name: member.name, designation: member.designation, contact: member.contact, sort_order: member.sort_order });
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [cropSource, setCropSource] = useState("");
  useEffect(() => {
    if (!photo) { setPreview(""); return; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  useEffect(() => () => { if (cropSource.startsWith("blob:")) URL.revokeObjectURL(cropSource); }, [cropSource]);
  function selectPhoto(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { toast.error("Choose a JPG, PNG or WebP photo"); return; }
    if (file.size > 2 * 1024 * 1024) { toast.error("Photo must be no larger than 2 MB"); return; }
    setCropSource(URL.createObjectURL(file));
  }
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const save = useServerFn(saveCommitteeMember);
  const upload = useServerFn(uploadCommitteePhoto);
  const remove = useServerFn(removeCommitteeMember);
  const qc = useQueryClient();
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true);
    try {
      await save({ data: { id: member.id, ...fields } });
      if (photo) { const form = new FormData(); form.set("id", member.id); form.set("photo", photo); await upload({ data: form }); }
      setPhoto(null);
      await qc.invalidateQueries({ queryKey: committeeQuery.queryKey });
      toast.success("Committee member saved");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Save failed"); }
    finally { setBusy(false); }
  }
  async function deleteMember() {
    setBusy(true);
    try { await remove({ data: { id: member.id } }); await qc.invalidateQueries({ queryKey: committeeQuery.queryKey }); toast.success("Member removed"); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not remove member"); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="overflow-hidden rounded-lg border border-border bg-card" aria-label={`Committee member ${member.sort_order}`}>
    <CommitteePhoto url={preview || member.photo_url} name={member.name} />
    <fieldset disabled={busy} className="space-y-3 p-4">
      {([['name', 'Name'], ['designation', 'Designation'], ['contact', 'Contact details']] as const).map(([key, label]) => <div className="space-y-1" key={key}><Label htmlFor={`${member.id}-${key}`}>{label}</Label><Input id={`${member.id}-${key}`} value={fields[key]} maxLength={key === 'name' ? 120 : key === 'designation' ? 160 : 240} required={key !== 'contact'} onChange={(e) => setFields({ ...fields, [key]: e.target.value })} /></div>)}
      <div className="space-y-1"><Label htmlFor={`${member.id}-order`}>Display order</Label><Input id={`${member.id}-order`} type="number" min={0} max={999} value={fields.sort_order} onChange={(e) => setFields({ ...fields, sort_order: Number(e.target.value) })} /></div>
      <div className="space-y-1"><Label htmlFor={`${member.id}-photo`}>Photo (JPG, PNG, WebP · max 2 MB)</Label><Input id={`${member.id}-photo`} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { selectPhoto(e.target.files?.[0]); e.target.value = ""; }} /></div>
      {(preview || member.photo_url) && <Button type="button" variant="outline" onClick={() => setCropSource(preview || member.photo_url)}><Crop />Crop & adjust</Button>}
      <div className="flex flex-wrap items-center gap-2"><Button type="submit">{busy ? <Loader2 className="animate-spin" /> : <Save />}Save member</Button><Button type="button" variant="ghost" size="icon" title="Remove member" aria-label="Remove member" onClick={() => setConfirmDelete(true)}><Trash2 /></Button></div>
      {confirmDelete && <div className="space-y-2 border-t border-border pt-3"><p className="text-sm">Remove this member from the homepage?</p><div className="flex gap-2"><Button type="button" variant="destructive" onClick={deleteMember}>Remove</Button><Button type="button" variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button></div></div>}
    </fieldset>
    {cropSource && <CommitteePhotoEditor key={cropSource} source={cropSource} onClose={() => setCropSource("")} onApply={setPhoto} />}
  </form>;
}