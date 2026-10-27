import { pageText, type PageKey } from "@/lib/page-content";

export function PageImage({ content, page }: { content: unknown; page: PageKey }) {
  const url = pageText(content, page, "image");
  return url ? <img src={url} alt="" width={960} height={480} className="mb-6 aspect-[2/1] w-full rounded-lg object-cover" /> : null;
}