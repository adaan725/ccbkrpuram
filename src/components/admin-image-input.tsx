import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Upload, X, Loader2 } from "lucide-react";
import { uploadSiteImage } from "@/fns/admin.functions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function AdminImageInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const upload = useServerFn(uploadSiteImage);
  const [busy, setBusy] = useState(false);
  return <div className="space-y-2"><Input aria-label="Image link" value={value} onChange={(e) => onChange(e.target.value)} placeholder="HTTPS image link" /><div className="flex items-center gap-2">
    <label className="relative"><Button type="button" variant="outline" size="sm" disabled={busy} asChild><span>{busy ? <Loader2 className="animate-spin" /> : <Upload />}Upload image</span></Button><input aria-label="Upload image" className="absolute inset-0 cursor-pointer opacity-0" type="file" accept="image/jpeg,image/png" disabled={busy} onChange={async (e) => {
      const file = e.target.files?.[0]; if (!file) return;
      setBusy(true); try { const data = new FormData(); data.set("image", file); const r = await upload({ data }); onChange(r.value); toast.success("Image uploaded — save to apply"); } catch (err) { toast.error(err instanceof Error ? err.message : "Upload failed"); } finally { setBusy(false); e.target.value = ""; }
    }} /></label>
    <Button type="button" size="sm" variant="ghost" disabled={!value || busy} onClick={() => onChange("")}><X />Clear image</Button>
  </div></div>;
}