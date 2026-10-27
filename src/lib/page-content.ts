import { z } from "zod";

export const PAGE_FIELDS = {
  home: { label: "Homepage", fields: { title: "Fest heading", intro: "Introduction", background: "Background image", about_heading: "About heading", about: "About the fest", committee_heading: "Committee heading", features_heading: "Highlights heading", features: "Highlights (one per line)", contact_heading: "Contact heading", faq_heading: "FAQ heading", faqs: "FAQs", closing_heading: "Closing heading", closing: "Closing message" } },
  events: { label: "Events", fields: { title: "Heading", intro: "Introduction", image: "Page image" } },
  registration: { label: "Event registration", fields: { title: "Form heading", intro: "Introduction" } },
  lookup: { label: "My registration lookup", fields: { title: "Heading", intro: "Introduction", image: "Page image" } },
  help: { label: "Rules & help", fields: { title: "Heading", intro: "Introduction", image: "Page image", faqs: "FAQs" } },
  portal: { label: "Payment & ticket page", fields: { title: "Heading", intro: "Introduction", image: "Page image" } },
  admin_login: { label: "Admin sign in", fields: { title: "Heading", intro: "Introduction", image: "Page image" } },
  staff_login: { label: "Staff sign in", fields: { title: "Heading", intro: "Introduction", image: "Page image" } },
} as const;
export type PageKey = keyof typeof PAGE_FIELDS;
export type PageContent = Partial<Record<PageKey, Record<string, string>>>;
export const imageSchema = z.string().trim().max(1000).refine((v) => {
  if (!v || /^site-image:[a-zA-Z0-9/-]+$/.test(v)) return true;
  if (v.startsWith("/") && !v.startsWith("//")) return true;
  try { const u = new URL(v); return u.protocol === "https:" && !u.username && !u.password; } catch { return false; }
}, "Use an HTTPS image link or upload an image");
export const pageSaveSchema = z.object({ page: z.enum(["home", "events", "registration", "lookup", "help", "portal", "admin_login", "staff_login"]), fields: z.record(z.string().max(10000)) }).superRefine((v, ctx) => {
  const allowed = PAGE_FIELDS[v.page].fields;
  for (const [key, value] of Object.entries(v.fields)) {
    if (!(key in allowed)) ctx.addIssue({ code: "custom", message: "Unknown page field", path: ["fields", key] });
    if (["image", "background"].includes(key) && !imageSchema.safeParse(value).success) ctx.addIssue({ code: "custom", message: "Use an HTTPS image link or upload an image", path: ["fields", key] });
    if (key === "faqs" && value.trim()) { try { parseFaqs(value); } catch { ctx.addIssue({ code: "custom", message: "Each FAQ needs a question and answer separated by |", path: ["fields", key] }); } }
  }
});
export function pageText(content: unknown, page: PageKey, key: string, fallback = "") {
  const value = (content as PageContent | null)?.[page]?.[key];
  return typeof value === "string" && value.trim() ? value : fallback;
}
export function parseFaqs(value: string): [string, string][] {
  return value.split("\n").filter((l) => l.trim()).map((l) => {
    const at = l.indexOf("|");
    if (at < 1 || !l.slice(at + 1).trim()) throw new Error("Invalid FAQ");
    return [l.slice(0, at).trim(), l.slice(at + 1).trim()];
  });
}
export function pageFaqs(content: unknown, page: PageKey, fallback: string[][]) {
  const value = pageText(content, page, "faqs");
  return value ? parseFaqs(value) : fallback;
}