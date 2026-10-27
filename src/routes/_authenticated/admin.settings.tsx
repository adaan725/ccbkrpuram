import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { StaffShell } from "@/components/staff-shell";
import { festQuery } from "@/lib/queries";
import { createStaff, listStaff, setStaffRole, updateSettings } from "@/fns/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  head: () => ({ meta: [{ title: "Fest settings — Cambridge@INARA Admin" }, { name: "description", content: "Fest settings — Admin management and review." }, { property: "og:title", content: "Fest settings — Cambridge@INARA Admin" }, { property: "og:description", content: "Fest settings — Admin management and review." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <StaffShell need={["admin"]}>
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <SettingsForm />
        <div className="space-y-8">
          <ChangePassword />
          <Staff />
        </div>
      </div>
    </StaffShell>
  ),
});

const FIELDS = [
  ["fest_name", "Fest name"], ["tagline", "Theme / tagline"], ["college_name", "Host college"], ["logo_url", "Logo image URL"],
  ["event_dates", "Event dates"], ["venue", "Venue"], ["upi_id", "Official UPI ID"], ["upi_payee_name", "UPI payee name"],
  ["payment_qr_url", "Payment QR image URL (optional — otherwise auto-generated from UPI ID)"],
  ["home_qr_url", "Homepage QR image URL (optional — shown above the footer)"], ["home_qr_caption", "Homepage QR caption (optional)"],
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
          <div key={k} className={`space-y-1 ${k === "payment_qr_url" || k === "home_qr_url" ? "sm:col-span-2" : ""}`}><Label className="text-xs">{l}</Label><Input value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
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
  const addStaff = useServerFn(createStaff);
  const q = useQuery({ queryKey: ["staff"], queryFn: () => list() });
  const [staffId, setStaffId] = useState("");
  const [password, setPassword] = useState("");
  const [role, setR] = useState<"admin" | "volunteer">("volunteer");
  const [busy, setBusy] = useState(false);
  async function add() {
    setBusy(true);
    try {
      const r = await addStaff({ data: { staffId, password, role } });
      toast.success(`Staff account "${r.staffId}" created — share the ID and password with them`);
      setStaffId("");
      setPassword("");
      q.refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }
  async function remove(em: string, r: "admin" | "volunteer") {
    try {
      await setRole({ data: { email: em, role: r, grant: false } });
      toast.success("Role removed");
      q.refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  }
  const label = (em: string) => (em.endsWith("@inara.local") ? em.replace("@inara.local", "") : em);
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
      <h2 className="text-2xl font-bold">Staff access</h2>
      <p className="text-sm text-muted-foreground">Create each account here with any staff ID and password, then share those details with the person. Choose <strong>Admin</strong> for full access (dashboard, payments, settings) or <strong>Volunteer</strong> for the entry scanner only. Staff can only sign in — there is no public sign-up.</p>
      <div className="space-y-2">
        <div className="flex gap-2">
          <Input placeholder="Staff ID (e.g. volunteer1)" value={staffId} onChange={(e) => setStaffId(e.target.value)} />
          <select className="rounded-md border border-input bg-transparent px-2 text-sm" value={role} onChange={(e) => setR(e.target.value as "admin" | "volunteer")}>
            <option value="volunteer">Volunteer (scanner only)</option><option value="admin">Admin (full access)</option>
          </select>
        </div>
        <div className="flex gap-2">
          <Input placeholder="Password (min 6 characters)" type="text" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button onClick={add} disabled={!staffId || password.length < 6 || busy}>{busy && <Loader2 className="animate-spin" />}Create</Button>
        </div>
      </div>
      <ul className="divide-y divide-border text-sm">
        {(q.data ?? []).map((s) => (
          <li key={s.user_id + s.role} className="flex items-center justify-between py-2">
            <span>{label(s.email)} <span className="ml-1 rounded bg-secondary px-1.5 py-0.5 text-xs text-secondary-foreground">{s.role}</span></span>
            <Button size="sm" variant="ghost" onClick={() => remove(s.email, s.role as "admin" | "volunteer")}>Remove</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChangePassword() {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function update(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      toast.success("Password updated successfully! Keep your new password safe.");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to change password");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={update} className="space-y-4 rounded-2xl border border-border bg-card p-6">
      <h2 className="text-2xl font-bold">Change password</h2>
      <p className="text-sm text-muted-foreground">
        Set a new private password for this admin account.
      </p>
      <div className="space-y-3">
        <div className="space-y-1">
          <Label className="text-xs">New password</Label>
          <Input
            placeholder="New password (min 6 characters)"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Confirm new password</Label>
          <Input
            placeholder="Confirm new password"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={!newPassword || busy}>
          {busy && <Loader2 className="animate-spin mr-2 h-4 w-4" />}
          Update password
        </Button>
      </div>
    </form>
  );
}
