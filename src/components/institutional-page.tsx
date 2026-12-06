import { useState } from "react";
import { queryOptions, useSuspenseQuery, type QueryClient } from "@tanstack/react-query";
import { getInstitutionalContent } from "@/fns/institutional.functions";
import { festQuery } from "@/lib/queries";
import { Link } from "@tanstack/react-router";
import { FileText } from "lucide-react";
import { PublicLayout } from "@/components/site-chrome";
import { institutionalSections, type DisplayEntry, type InstitutionalSection } from "@/lib/institutional-sections";

export function EntryContent({ entry, draft = false }: { entry: DisplayEntry; draft?: boolean }) {
  return (
    <>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {entry.year && <span>{entry.year}</span>}
        {entry.department && <span>{entry.department}</span>}
        {entry.volume && <span>Volume {entry.volume}</span>}
        {entry.issue && <span>Issue {entry.issue}</span>}
        {entry.edition && <span>{entry.edition}</span>}
      </div>
      {entry.body && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7">{entry.body}</p>}
      {entry.attachments.filter(({ url }) => url).map(({ name, mime, url }) => (
        mime === "application/pdf" ? (
          <details className="mt-4 rounded-lg border border-border p-3" key={url}>
            <summary className="cursor-pointer break-words text-sm font-medium">PDF preview · {name}</summary>
            <div className="mt-3">
              <PdfPreview url={url} name={name} />
            </div>
            <div className="mt-3 flex gap-4 text-sm text-primary">
              <a href={url} target="_blank" rel="noreferrer">Open PDF</a>
              {!draft && <a href={`${url}?download=1`}>Download PDF</a>}
            </div>
          </details>
        ) : (
          <figure className="mt-4" key={url}>
            <img src={url} alt={name} loading="lazy" className="max-h-[32rem] max-w-full rounded-lg object-contain" />
          </figure>
        )
      ))}
      {entry.video && <a href={entry.video} target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm font-semibold text-primary">Watch video</a>}
    </>
  );
}

function PdfPreview({ url, name }: { url: string; name: string }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <iframe src={url} title={name} className="h-[55vh] w-full rounded border border-border" />
  ) : (
    <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 text-sm text-primary">
      <FileText className="size-4" /> Load PDF preview
    </button>
  );
}

function InstitutionalPage({ section, items, unavailable }: {
  section: InstitutionalSection;
  items: Array<{ id: string; entry: DisplayEntry }>;
  unavailable?: boolean;
}) {
  const [year, setYear] = useState("");
  const config = institutionalSections[section];
  const years = [...new Set(items.map(({ entry }) => entry.year).filter(Boolean))].sort().reverse();
  const visible = year ? items.filter(({ entry }) => entry.year === year) : items;

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-12">
        <h1 className="home-heading text-4xl font-bold sm:text-5xl">{config.title}</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">{config.description}</p>
        {section === "fest" && (
          <section className="mt-8 rounded-xl border border-border bg-card p-5">
            <h2 className="text-xl font-bold">INARA 2026</h2>
            <p className="mt-2 text-sm text-muted-foreground">13–14 November 2026 · Cambridge College</p>
            <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold text-primary">
              <Link to="/" hash="about">About INARA</Link>
              <Link to="/events">Event Archive</Link>
              <Link to="/wall-of-fame">Wall of Fame</Link>
              <Link to="/dj-host">Performances and photos</Link>
            </div>
          </section>
        )}
        {years.length > 0 && (
          <label className="mt-8 flex flex-wrap items-center gap-3 text-sm font-semibold">
            Academic year
            <select value={year} onChange={(event) => setYear(event.target.value)} className="rounded-md border border-border bg-background px-3 py-2">
              <option value="">All years</option>
              {years.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
        )}
        {unavailable && <p role="status" className="mt-8 rounded-lg border border-border p-4">Published entries are temporarily unavailable.</p>}
        <div className="mt-8 space-y-7">
          {config.topics.map((topic) => {
            const entries = visible.filter(({ entry }) => entry.topic === topic);
            return (
              <section key={topic} className="rounded-xl border border-border bg-card p-5 sm:p-6">
                <h2 className="text-lg font-bold">{topic}</h2>
                {entries.length > 0 ? (
                  <div className="mt-3 divide-y divide-border">
                    {entries.map(({ id, entry }) => (
                      <article key={id} id={id} className="scroll-mt-32 py-4">
                        <h3 className="mb-2 font-semibold">{entry.title}</h3>
                        <EntryContent entry={entry} />
                      </article>
                    ))}
                  </div>
                ) : <p className="mt-2 text-sm text-muted-foreground">No entries published for this view.</p>}
              </section>
            );
          })}
        </div>
      </div>
    </PublicLayout>
  );
}

export function institutionalRouteOptions(section: InstitutionalSection) {
  const { title, description } = institutionalSections[section];
  const contentQuery = queryOptions({
    queryKey: ["institutional", section],
    queryFn: async () => {
      try {
        return { items: await getInstitutionalContent({ data: { section } }), unavailable: false };
      } catch {
        return { items: [], unavailable: true };
      }
    },
  });

  return {
    loader: async ({ context }: { context: { queryClient: QueryClient } }) => {
      await Promise.all([
        context.queryClient.ensureQueryData(festQuery),
        context.queryClient.ensureQueryData(contentQuery),
      ]);
    },
    head: () => ({
      meta: [
        { title: `${title} | Cambridge College` },
        { name: "description", content: description },
        { property: "og:title", content: `${title} | Cambridge College` },
        { property: "og:description", content: description },
      ],
      links: [{ rel: "canonical", href: `https://ccbkrpuram.in/${section}` }],
    }),
    component: function SectionPage() {
      useSuspenseQuery(festQuery);
      const { data } = useSuspenseQuery(contentQuery);
      return <InstitutionalPage section={section} {...data} />;
    },
  };
}
