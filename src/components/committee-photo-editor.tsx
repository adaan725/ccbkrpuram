import { useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Check, Loader2, RotateCcw, ZoomIn } from "lucide-react";
import { toast } from "sonner";
import { cropCommitteePhoto } from "@/lib/crop-photo";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function CommitteePhotoEditor({ source, onClose, onApply }: { source: string; onClose: () => void; onApply: (file: File) => void }) {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  async function apply() {
    if (!area) return;
    setBusy(true);
    try { onApply(await cropCommitteePhoto(source, area)); onClose(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not crop photo"); }
    finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <DialogContent className="max-h-[95dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto" aria-describedby={undefined}>
      <DialogHeader><DialogTitle>Adjust committee photo</DialogTitle><DialogDescription className="sr-only">Crop and position the committee portrait.</DialogDescription></DialogHeader>
      <div className="committee-crop relative aspect-square w-full overflow-hidden rounded-lg bg-muted">
        <Cropper image={source} crop={position} zoom={zoom} aspect={1} cropShape="round" showGrid={false} onCropChange={setPosition} onZoomChange={setZoom} onCropComplete={(_, pixels) => setArea(pixels)} onMediaLoaded={() => {}} />
      </div>
      <div className="space-y-3"><Label htmlFor="committee-photo-zoom" className="flex items-center gap-2"><ZoomIn className="h-4 w-4" />Zoom</Label><Slider id="committee-photo-zoom" aria-label="Photo zoom" min={1} max={3} step={0.05} value={[zoom]} onValueChange={([value]) => setZoom(value)} disabled={busy} /></div>
      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={() => { setPosition({ x: 0, y: 0 }); setZoom(1); }}><RotateCcw />Reset</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="button" disabled={busy || !area} onClick={apply}>{busy ? <Loader2 className="animate-spin" /> : <Check />}Apply crop</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}