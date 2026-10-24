import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { normalizeStaffId, isValidStaffId } from "@/lib/staff-id";
import { supabase } from "@/integrations/supabase/client";
import { PublicLayout } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/admin-login")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string | undefined } => {
    const r = s["redirect"];
    return { redirect: typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? r : undefined };
  },
  head: () => ({
    meta: [
      { title: "Admin login — INARA" }, { property: "og:title", content: "Admin login — INARA" }, { property: "og:description", content: "Sign in for fest organisers." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Sign in for fest organisers." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLogin,
});

function AdminLogin() {
  const nav = useNavigate();
  const { redirect } = Route.useSearch();
  const [adminId, setAdminId] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const id = normalizeStaffId(adminId);
      if (!isValidStaffId(id)) throw new Error("Enter your admin ID");
      const { error } = await supabase.auth.signInWithPassword({ email: `${id}@inara.local`, password });
      if (error) throw new Error("Incorrect admin ID or password");
      const { data: { user } } = await supabase.auth.getUser();
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user!.id);
      const list = (roles ?? []).map((r) => r.role);
      if (!list.includes("admin")) {
        await supabase.auth.signOut();
        throw new Error("This login is for admins only. Volunteers: use the staff login.");
      }
      nav({ to: redirect ?? "/admin", replace: true });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-sm px-4 py-16">
        <ShieldCheck className="h-9 w-9 text-primary" />
        <h1 className="mt-4 text-3xl font-bold">Admin sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">For fest organisers only. Volunteer? Use the <a href="/auth" className="text-primary underline">staff login</a>.</p>
        <form onSubmit={go} className="mt-8 space-y-4 rounded-2xl border border-primary/40 bg-card p-6 shadow-glow">
          <div className="space-y-1.5">
            <Label htmlFor="adminId">Admin ID</Label>
            <Input id="adminId" type="text" required autoComplete="username" placeholder="e.g. admin" value={adminId} onChange={(e) => setAdminId(e.target.value)} />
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
      </div>
    </PublicLayout>
  );
}
