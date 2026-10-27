import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient, queryOptions } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Save, Loader2, RotateCcw } from "lucide-react";
import { getAdminPages, saveAdminPage } from "@/fns/admin.functions";
import { PAGE_FIELDS, type PageKey, type PageContent } from "@/lib/page-content";
import { StaffShell } from "@/components/staff-shell";
import { AdminImageInput } from "@/components/admin-image-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const pagesQuery = queryOptions({ queryKey: ["admin-pages"], queryFn: () => getAdminPages() });
export const Route = createFileRoute("/_authenticated/admin/pages")({
  loader: ({ context }) => context.queryClient.ensureQueryData(pagesQuery),
  head: () => ({ meta: [{ title: "Edit pages — Cambridge@INARA Admin" }, { name: "description", content: "Manage Cambridge@INARA page text and images." }, { property: "og:title", content: "Edit pages — Cambridge@INARA Admin" }, { property: "og:description", content: "Manage Cambridge@INARA page text and images." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex" }] }),
  component: () => <StaffShell need={["admin"]}><Pages /></StaffShell>,
});
function Pages() {
  const { data } = useSuspenseQuery(pagesQuery);
  const [page, setPage] = useState<PageKey>("home");
  return <div className="space-y-6"><h1 className="text-3xl font-bold">Edit pages</h1><div className="flex flex-wrap gap-3 text-sm"><Button variant="outline" asChild><Link to="/admin/settings">Logo, QR & official details</Link></Button><Button variant="outline" asChild><Link to="/admin/events">Event text & images</Link></Button><Button variant="outline" asChild><Link to="/admin">Committee photos & details</Link></Button></div><div className="grid gap-6 md:grid-cols-[220px_1fr]"><nav className="flex flex-wrap gap-2 md:flex-col">{Object.entries(PAGE_FIELDS).map(([key, info]) => <Button key={key} variant={page === key ? "secondary" : "ghost"} className="justify-start" onClick={() => setPage(key as PageKey)}>{info.label}</Button>)}</nav><PageForm key={`${page}-${JSON.stringify(data)}`} page={page} initial={(data as PageContent)?.[page] ?? {}} /></div></div>;
}
function PageForm({ page, initial }: { page: PageKey; initial: Record<string, string> }) {
  const [fields, setFields] = useState(initial);
  const [busy, setBusy] = useState(false);
  const save = useServerFn(saveAdminPage);
  const qc = useQueryClient();
  return <form className="max-w-3xl space-y-5" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { await save({ data: { page, fields } }); await Promise.all([qc.invalidateQueries({ queryKey: ["admin-pages"] }), qc.invalidateQueries({ queryKey: ["fest"] }), qc.invalidateQueries({ queryKey: ["reg"] })]); toast.success("Page saved"); } catch (err) { toast.error(err instanceof Error ? err.message : "Save failed"); } finally { setBusy(false); } }}>
    <h2 className="text-2xl font-bold">{PAGE_FIELDS[page].label}</h2>
    {Object.entries(PAGE_FIELDS[page].fields).map(([key, label]) => <div key={key} className="space-y-2"><Label htmlFor={`page-${key}`}>{label}</Label>{["image", "background"].includes(key) ? <AdminImageInput value={fields[key] ?? ""} onChange={(v) => setFields({ ...fields, [key]: v })} /> : <Textarea id={`page-${key}`} value={fields[key] ?? ""} rows={key === "about" || key === "faqs" ? 6 : 2} placeholder={key === "faqs" ? "Question | Answer (one pair per line)" : "Leave blank to keep the original text"} onChange={(e) => setFields({ ...fields, [key]: e.target.value })} />}</div>)}
    <div className="flex gap-3"><Button disabled={busy} type="submit">{busy ? <Loader2 className="animate-spin" /> : <Save />}Save page</Button><Button type="button" variant="outline" onClick={() => { if (window.confirm("Reset this page to its original text and images? Save to apply.")) setFields({}); }}><RotateCcw />Reset</Button></div>
  </form>;
}