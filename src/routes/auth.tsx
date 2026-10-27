import { useSuspenseQuery } from "@tanstack/react-query";
import { festQuery } from "@/lib/queries";
import { pageText } from "@/lib/page-content";
import { PageImage } from "@/components/page-image";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ScanLine } from "lucide-react";
import { PublicLayout } from "@/components/site-chrome";
import { StaffLoginForm } from "@/components/staff-login-form";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string | undefined } => {
    const r = s["redirect"];
    return { redirect: typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? r : undefined };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(festQuery),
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
  const { data } = useSuspenseQuery(festQuery);
  const content = data.settings.page_content;
  const { redirect } = Route.useSearch();
  return (
    <PublicLayout>
      <div className="mx-auto max-w-sm px-4 py-16">
        <PageImage content={content} page="staff_login" />
        <ScanLine className="h-9 w-9 text-coral" />
        <h1 className="mt-4 text-3xl font-bold">{pageText(content, "staff_login", "title", "Staff sign in")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">For gate volunteers. Students don't need an account. Organiser? Use the <Link to="/admin-login" className="text-coral underline">admin login</Link>.</p>
        <p className="mt-3 whitespace-pre-line text-sm text-muted-foreground">{pageText(content, "staff_login", "intro")}</p>
        <StaffLoginForm kind="staff" redirect={redirect} />
        <p className="mt-4 text-xs text-muted-foreground">Staff accounts are created by the organiser. If you don't have a staff ID and password, ask your organiser.</p>
      </div>
    </PublicLayout>
  );
}
