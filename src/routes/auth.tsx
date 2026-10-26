import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Lock, Eye, EyeOff, ScanLine } from "lucide-react";
import { normalizeStaffId, isValidStaffId } from "@/lib/staff-id";
import { supabase } from "@/integrations/supabase/client";
import { PublicLayout } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string | undefined } => {
    const r = s["redirect"];
    return { redirect: typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? r : undefined };
  },
  head: () => ({
    meta: [
      { title: "Staff login — Cambridge@INARA" }, { property: "og:title", content: "Staff login — Cambridge@INARA" }, { property: "og:description", content: "Sign in for fest volunteers." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Sign in for fest volunteers." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Auth,
});

function Auth() {
  const nav = useNavigate();
  const { redirect } = Route.useSearch();
  const [staffId, setStaffId] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const id = normalizeStaffId(staffId);
      if (!isValidStaffId(id)) throw new Error("Enter the staff ID given by your organiser");
      const { error } = await supabase.auth.signInWithPassword({ email: `${id}@inara.local`, password });
      if (error) throw new Error("Incorrect staff ID or password");
      const { data: { user } } = await supabase.auth.getUser();
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user!.id);
      const list = (roles ?? []).map((r) => r.role);
      if (!list.includes("volunteer") && !list.includes("admin")) {
        await supabase.auth.signOut();
        throw new Error("This account has no staff access. Ask your organiser.");
      }
      nav({ to: redirect ?? (list.includes("volunteer") ? "/scan" : "/admin"), replace: true });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-sm px-4 py-16">
        <ScanLine className="h-9 w-9 text-coral" />
        <h1 className="mt-4 text-3xl font-bold">Staff sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">For gate volunteers. Students don't need an account. Organiser? Use the <a href="/admin-login" className="text-coral underline">admin login</a>.</p>
        <form onSubmit={go} className="mt-8 space-y-4 rounded-2xl border border-border bg-card p-6">
          <div className="space-y-1.5">
            <Label htmlFor="staffId">Staff ID</Label>
            <Input id="staffId" type="text" required autoComplete="username" placeholder="e.g. volunteer1" value={staffId} onChange={(e) => setStaffId(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw">Password</Label>
            <div className="relative">
              <Input id="pw" type={showPw ? "text" : "password"} required minLength={8} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="pr-10" />
              <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <Button type="submit" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />}Sign in</Button>
        </form>
        <p className="mt-4 text-xs text-muted-foreground">Staff accounts are created by the organiser. If you don't have a staff ID and password, ask your organiser.</p>
      </div>
    </PublicLayout>
  );
}
