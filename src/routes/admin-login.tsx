import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { AdminLayout } from "@/components/admin-layout";
import { StaffLoginForm } from "@/components/staff-login-form";

export const Route = createFileRoute("/admin-login")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string | undefined } => {
    const r = s["redirect"];
    return { redirect: typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? r : undefined };
  },
  head: () => ({
    meta: [
      { title: "Admin login — Cambridge@INARA" }, { property: "og:title", content: "Admin login — Cambridge@INARA" }, { property: "og:description", content: "Sign in for fest organisers." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Sign in for fest organisers." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLogin,
});

function AdminLogin() {
  const { redirect } = Route.useSearch();
  return (
    <AdminLayout>
      <div className="mx-auto max-w-sm px-4 py-16">
        <ShieldCheck className="h-9 w-9 text-coral" />
        <h1 className="mt-4 text-3xl font-bold">Admin sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">For fest organisers only. Volunteer? Use the <Link to="/auth" className="text-coral underline">staff login</Link>.</p>
        <StaffLoginForm kind="admin" redirect={redirect} />
      </div>
    </AdminLayout>
  );
}
