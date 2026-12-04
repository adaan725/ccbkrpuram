import { useState } from "react";
import { UserRound } from "lucide-react";

export function CommitteePhoto({ url, name }: { url: string; name: string }) {
  const [failedUrl, setFailedUrl] = useState("");
  return (
    <div className="px-5 pt-6">
      <div className="mx-auto flex aspect-square w-40 max-w-full items-center justify-center overflow-hidden rounded-full border border-[#E5E7EB] bg-[#F5F6F7]">
        {url && failedUrl !== url ? (
          <img src={url} alt={name} onError={() => setFailedUrl(url)} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-3 text-[#737373]">
            <UserRound className="h-16 w-16" strokeWidth={1} />
            <span className="text-xs">[Member photo]</span>
          </div>
        )}
      </div>
    </div>
  );
}
