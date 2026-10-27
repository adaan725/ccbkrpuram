import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { pageText, pageFaqs } from "@/lib/page-content";
import { PageImage } from "@/components/page-image";
import { festQuery } from "@/lib/queries";
import { PublicLayout } from "@/components/site-chrome";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export const Route = createFileRoute("/help")({
  loader: ({ context }) => context.queryClient.ensureQueryData(festQuery),
  head: () => ({
    meta: [
      { title: "Rules & FAQs — Cambridge@INARA" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "General rules, payment terms and frequently asked questions." },
      { property: "og:title", content: "Fest rules & FAQs" },
      { property: "og:description", content: "Everything you need to know before registering." },
    ],
  }),
  component: Help,
});

const FAQ = [
  ["How do I pay?", "After registering, pay the exact amount to the official UPI ID shown on your payment page, then upload the screenshot and UTR number."],
  ["When do I get my ticket?", "Only after an organiser manually verifies your payment. Your private registration link will then show the QR ticket."],
  ["My payment was rejected. What now?", "Open your registration link, read the reason, and submit a corrected payment proof."],
  ["I lost my registration link.", "Use “My registration” with your registration ID, email and mobile number to get a new link."],
  ["Can one ticket be used twice?", "No. Each QR ticket is valid for a single entry and is checked against our database at the gate."],
  ["Are fees refundable?", "No. Fees once paid are non-refundable unless an event is cancelled by organisers."],
];

function Help() {
  const { data } = useSuspenseQuery(festQuery);
  const s = data.settings;
  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl px-4 py-12">
        <PageImage content={s.page_content} page="help" /><h1 className="text-4xl font-bold">{pageText(s.page_content, "help", "title", "Rules & FAQs")}</h1><p className="mt-3 whitespace-pre-line text-muted-foreground">{pageText(s.page_content, "help", "intro")}</p>
        <section className="mt-8 rounded-2xl border border-border bg-card p-6">
          <h2 className="text-xl font-bold">General rules</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            {s.rules.split(/(?<=\.)\s+|\n+/).filter(Boolean).map((r: string, i: number) => <li key={i}>{r}</li>)}
          </ul>
        </section>
        <section className="mt-8">
          <h2 className="text-xl font-bold">FAQs</h2>
          <Accordion type="single" collapsible className="mt-3">
            {pageFaqs(s.page_content, "help", FAQ).map(([q, a]) => (
              <AccordionItem key={q} value={q ?? "faq"}><AccordionTrigger>{q}</AccordionTrigger><AccordionContent className="text-muted-foreground">{a}</AccordionContent></AccordionItem>
            ))}
          </Accordion>
        </section>
        <p className="mt-8 text-sm text-muted-foreground">Still stuck? Contact {s.contact_email} · {s.contact_phone}</p>
      </div>
    </PublicLayout>
  );
}
