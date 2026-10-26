import { useState } from "react";
import { UserRound } from "lucide-react";

export function CommitteePhoto({ url, name }: { url: string; name: string }) {
  const [failed, setFailed] = useState(false);
  return <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-muted">
    {url && !failed ? <img src={url} alt={name} onError={() => setFailed(true)} loading="lazy" className="h-full w-full object-cover" /> : <div className="flex flex-col items-center gap-3 text-muted-foreground"><UserRound className="h-16 w-16" strokeWidth={1} /><span className="text-xs">[Member photo]</span></div>}
  </div>;
}