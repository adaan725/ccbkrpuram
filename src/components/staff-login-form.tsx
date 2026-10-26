import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { isValidStaffId, normalizeStaffId } from "@/lib/staff-id";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type StaffLoginKind = "admin" | "staff";

/**
 * One sign-in form for both organiser doors: admins only pass the admin check,
 * staff accepts volunteers and admins. Used by /admin-login, /auth and the hidden
 * homepage overlay so the role rules live in exactly one place.
 */
export function StaffLoginForm({ kind, redirect, onDone }: { kind: StaffLoginKind; redirect?: string | undefined; onDone?: (() => void) | undefined }) {
  const nav = useNavigate();
  const isAdmin = kind === "admin";
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const staffId = normalizeStaffId(id);
      if (!isValidStaffId(staffId)) throw new Error(isAdmin ? "Enter your admin ID" : "Enter the staff ID given by your organiser");
      const { error } = await supabase.auth.signInWithPassword({ email: `${staffId}@inara.local`, password });
      if (error) throw new Error(isAdmin ? "Incorrect admin ID or password" : "Incorrect staff ID or password");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Your sign-in could not be verified. Please try again.");
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
      const list = (roles ?? []).map((r) => r.role);
      if (isAdmin && !list.includes("admin")) {
        await supabase.auth.signOut();
        throw new Error("This login is for admins only. Volunteers: use the staff login.");
      }
      if (!isAdmin && !list.includes("volunteer") && !list.includes("admin")) {
        await supabase.auth.signOut();
        throw new Error("This account has no staff access. Ask your organiser.");
      }
      onDone?.();
      nav({ to: redirect ?? (isAdmin || list.includes("admin") ? "/admin" : "/scan"), replace: true });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={go} className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-6">
      <div className="space-y-1.5">
        <Label htmlFor="staff-login-id">{isAdmin ? "Admin ID" : "Staff ID"}</Label>
        <Input id="staff-login-id" type="text" required autoComplete="username" placeholder={isAdmin ? "e.g. admin" : "e.g. volunteer1"} value={id} onChange={(e) => setId(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="staff-login-pw">Password</Label>
        <div className="relative">
          <Input id="staff-login-pw" type={showPw ? "text" : "password"} required minLength={6} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="pr-10" />
          <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
            {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      <Button type="submit" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />}Sign in</Button>
    </form>
  );
}
