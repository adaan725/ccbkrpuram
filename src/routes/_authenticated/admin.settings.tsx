import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { StaffShell } from "@/components/staff-shell";
import { festQuery } from "@/lib/queries";
import { listStaff, setStaffRole, updateSettings } from "@/fns/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  head: () => ({ meta: [{ title: "Fest settings — Admin" }, { name: "description", content: "Fest settings — Admin management and review." }, { property: "og:title", content: "Fest settings — Admin" }, { property: "og:description", content: "Fest settings — Admin management and review." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <StaffShell need={["admin"]}>
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <SettingsForm />
        <Staff />
      </div>
    </StaffShell>
  ),
});

const FIELDS = [
  ["fest_name", "Fest name"], ["tagline", "Theme / tagline"], ["college_name", "Host college"], ["logo_url", "Logo image URL"],
  ["event_dates", "Event dates"], ["venue", "Venue"], ["upi_id", "Official UPI ID"], ["upi_payee_name", "UPI payee name"],
  ["payment_qr_url", "Payment QR image URL (optional — otherwise auto-generated from UPI ID)"],
  ["contact_email", "Contact email"], ["contact_phone", "Contact phone"], ["organizer", "Organising committee"],
] as const;

function SettingsForm() {
  const q = useQuery(festQuery);
  const save = useServerFn(updateSettings);
  const qc = useQueryClient();
  const [f, setF] = useState<Record<string, string>>({});
  const [autoOn, setAutoOn] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (q.data) setAutoOn((q.data.settings as { auto_confirm_payments?: boolean }).auto_confirm_payments !== false);
    if (q.data) setF(Object.fromEntries(Object.entries(q.data.settings).map(([k, v]) => [k, (v as string) ?? ""])));
  }, [q.data]);
  if (!q.data) return <Loader2 className="h-6 w-6 animate-spin" />;
  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { id: _i, updated_at: _u, auto_confirm_payments: _a, ...rest } = f;
      await save({ data: { ...rest, auto_confirm_payments: autoOn } as never });
      toast.success("Settings saved");
      qc.invalidateQueries({ queryKey: ["fest"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={go} className="space-y-4 rounded-2xl border border-border bg-card p-6">
      <h1 className="text-2xl font-bold">Fest settings</h1>
      <p className="text-sm text-muted-foreground">Placeholders in [brackets] must be replaced with official details before going live.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map(([k, l]) => (
          <div key={k} className={`space-y-1 ${k === "payment_qr_url" ? "sm:col-span-2" : ""}`}><Label className="text-xs">{l}</Label><Input value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
        ))}
      </div>
      <label className="flex items-start gap-3 rounded-xl border border-border p-3 text-sm">
        <input type="checkbox" className="mt-1" checked={autoOn} onChange={(e) => setAutoOn(e.target.checked)} />
        <span><span className="font-medium">Automatically verify payments</span><br /><span className="text-muted-foreground">Issue the ticket instantly when the screenshot looks genuine, is paid to the official UPI ID above, and the amount and transaction ID match. Anything doubtful still waits for staff review.</span></span>
      </label>
      <div className="space-y-1"><Label className="text-xs">General rules</Label><Textarea rows={5} value={f["rules"] ?? ""} onChange={(e) => setF({ ...f, rules: e.target.value })} /></div>
      <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />}Save settings</Button>
    </form>
  );
}

function Staff() {
  const list = useServerFn(listStaff);
  const setRole = useServerFn(setStaffRole);
  const q = useQuery({ queryKey: ["staff"], queryFn: () => list() });
  const [email, setEmail] = useState("");
  const [role, setR] = useState<"admin" | "volunteer">("volunteer");
  async function change(em: string, r: "admin" | "volunteer", grant: boolean) {
    try {
      await setRole({ data: { email: em, role: r, grant } });
      toast.success(grant ? "Role granted" : "Role removed");
      q.refetch();
      setEmail("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  }
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
      <h2 className="text-2xl font-bold">Staff access</h2>
      <p className="text-sm text-muted-foreground">Staff sign up on the staff login page, then you grant them a role here. Volunteers can only use the entry scanner.</p>
      <div className="flex gap-2">
        <Input placeholder="staff@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <select className="rounded-md border border-input bg-transparent px-2 text-sm" value={role} onChange={(e) => setR(e.target.value as "admin" | "volunteer")}>
          <option value="volunteer">Volunteer</option><option value="admin">Admin</option>
        </select>
        <Button onClick={() => change(email, role, true)} disabled={!email}>Grant</Button>
      </div>
      <ul className="divide-y divide-border text-sm">
        {(q.data ?? []).map((s) => (
          <li key={s.user_id + s.role} className="flex items-center justify-between py-2">
            <span>{s.email} <span className="ml-1 rounded bg-secondary px-1.5 py-0.5 text-xs">{s.role}</span></span>
            <Button size="sm" variant="ghost" onClick={() => change(s.email, s.role as "admin" | "volunteer", false)}>Remove</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
