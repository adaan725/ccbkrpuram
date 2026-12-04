import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronRight, Menu, X } from "lucide-react";
import { CollegeHeader } from "@/components/college-chrome";

const JOURNAL_NAV_ITEMS = [
  { label: "Home", href: "#journal-home" },
  { label: "About", href: "#about" },
  { label: "Current Issue", href: "#current-issue" },
  { label: "Archives", href: "#archives" },
  { label: "Submit Article", href: "#submit-article" },
  { label: "Publisher", href: "#publisher" },
  { label: "Contact", href: "#contact" },
  { label: "Gallery", href: "#gallery" },
] as const;

const JOURNAL_INFO_ITEMS = [
  { label: "Editorial Advisory Board", href: "#editorial-advisory-board" },
  { label: "Aim & Scope", href: "#aim-and-scope" },
  { label: "Author Guidelines", href: "#author-guidelines" },
  { label: "Ethics Policy", href: "#ethics-policy" },
] as const;

const NEWSLETTER_SECTIONS = [
  { id: "latest-newsletter", title: "Latest Newsletter" },
  { id: "previous-newsletter-archives", title: "Previous Newsletter Archives" },
  { id: "newsletter-publications", title: "Newsletter Publications" },
] as const;

export const Route = createFileRoute("/journal-newsletter")({
  head: () => ({
    meta: [
      { title: "Journal & Newsletter — Cambridge College KR Puram" },
      {
        name: "description",
        content: "Academic Journal and Institutional Newsletter portal of Cambridge College, KR Puram, Bengaluru.",
      },
      { property: "og:title", content: "Journal & Newsletter — Cambridge College KR Puram" },
      { property: "og:type", content: "website" },
      { name: "theme-color", content: "#142B45" },
    ],
  }),
  component: JournalNewsletterPage,
});

function JournalNewsletterPage() {
  const [journalMenuOpen, setJournalMenuOpen] = useState(false);

  return (
    <div className="college-shell flex min-h-screen flex-col bg-[#FFFFFF] text-[#252525]">
      <CollegeHeader />

      {/* Visually distinct secondary navigation for the Journal & Newsletter section */}
      <div className="border-b border-[#E5E7EB] bg-[#F5F6F7]">
        <div className="mx-auto flex min-h-12 max-w-[1200px] items-center justify-between gap-4 px-5 py-2 sm:px-8">
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#142B45]">
            Journal &amp; Newsletter
          </span>

          <nav aria-label="Journal navigation" className="hidden items-center gap-5 lg:flex xl:gap-6">
            {JOURNAL_NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="whitespace-nowrap py-1 text-[13px] font-medium text-[#252525] transition-colors hover:text-[#142B45]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <button
            type="button"
            className="-mr-2 inline-flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-[#142B45] lg:hidden"
            aria-label={journalMenuOpen ? "Close journal navigation" : "Open journal navigation"}
            aria-expanded={journalMenuOpen}
            aria-controls="journal-mobile-nav"
            onClick={() => setJournalMenuOpen((prev) => !prev)}
          >
            <span>Journal Menu</span>
            {journalMenuOpen ? <X className="h-4 w-4 stroke-[1.75]" /> : <Menu className="h-4 w-4 stroke-[1.75]" />}
          </button>
        </div>

        {journalMenuOpen && (
          <nav
            id="journal-mobile-nav"
            aria-label="Mobile journal navigation"
            className="border-t border-[#E5E7EB] bg-[#FFFFFF] lg:hidden"
          >
            <div className="mx-auto grid max-w-[1200px] grid-cols-1 divide-y divide-[#E5E7EB] sm:grid-cols-2 sm:divide-y-0">
              {JOURNAL_NAV_ITEMS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setJournalMenuOpen(false)}
                  className="px-5 py-3 text-sm font-medium text-[#252525] transition-colors hover:bg-[#F5F6F7] hover:text-[#142B45] sm:border-b sm:border-[#E5E7EB] sm:px-8"
                >
                  {item.label}
                </a>
              ))}
            </div>
          </nav>
        )}
      </div>

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-10 sm:px-8 sm:py-14">
        {/* Journal Home Header */}
        <section id="journal-home" className="scroll-mt-36 border-b border-[#E5E7EB] pb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#737373]">
            Cambridge College, KR Puram
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-[#142B45] sm:text-3xl">
            Journal &amp; Newsletter
          </h1>
        </section>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_300px] lg:items-start">
          {/* Primary Academic Sections */}
          <div className="space-y-10">
            {/* Journal Information Sections */}
            <section aria-labelledby="journal-info-heading" className="space-y-6">
              <h2 id="journal-info-heading" className="text-xs font-semibold uppercase tracking-[0.12em] text-[#737373]">
                Journal Information
              </h2>

              <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] bg-[#FFFFFF]">
                {JOURNAL_INFO_ITEMS.map((item) => (
                  <section key={item.href} id={item.href.slice(1)} className="scroll-mt-36 p-6">
                    <h3 className="text-lg font-semibold text-[#142B45]">{item.label}</h3>
                  </section>
                ))}
              </div>
            </section>

            {/* Journal Navigation Sections */}
            <section aria-labelledby="journal-sections-heading" className="space-y-6">
              <h2
                id="journal-sections-heading"
                className="text-xs font-semibold uppercase tracking-[0.12em] text-[#737373]"
              >
                Journal Sections
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                {JOURNAL_NAV_ITEMS.filter((item) => item.href !== "#journal-home").map((item) => (
                  <section
                    key={item.href}
                    id={item.href.slice(1)}
                    className="scroll-mt-36 border border-[#E5E7EB] bg-[#FFFFFF] p-6"
                  >
                    <h3 className="text-base font-semibold text-[#142B45]">{item.label}</h3>
                  </section>
                ))}
              </div>
            </section>

            {/* Newsletter Section */}
            <section id="newsletter" aria-labelledby="newsletter-heading" className="scroll-mt-36 space-y-6">
              <div className="border-t border-[#E5E7EB] pt-10">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#737373]">
                  Institutional Publications
                </p>
                <h2 id="newsletter-heading" className="mt-2 text-xl font-semibold text-[#142B45] sm:text-2xl">
                  Newsletter
                </h2>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {NEWSLETTER_SECTIONS.map((item) => (
                  <section
                    key={item.id}
                    id={item.id}
                    className="scroll-mt-36 border border-[#E5E7EB] bg-[#F5F6F7] p-6"
                  >
                    <h3 className="text-base font-semibold text-[#142B45]">{item.title}</h3>
                  </section>
                ))}
              </div>
            </section>
          </div>

          {/* Journal Information Quick Navigation Sidebar */}
          <aside className="space-y-6 lg:sticky lg:top-36">
            <nav aria-label="Journal information navigation" className="border border-[#E5E7EB] bg-[#F5F6F7]">
              <div className="border-b border-[#E5E7EB] px-5 py-3.5">
                <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#142B45]">
                  Journal Information
                </h2>
              </div>
              <ul className="divide-y divide-[#E5E7EB] bg-[#FFFFFF]">
                {JOURNAL_INFO_ITEMS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="flex items-center justify-between px-5 py-3 text-sm font-medium text-[#252525] transition-colors hover:bg-[#F5F6F7] hover:text-[#142B45]"
                    >
                      <span>{item.label}</span>
                      <ChevronRight className="h-4 w-4 text-[#737373]" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Newsletter navigation" className="border border-[#E5E7EB] bg-[#F5F6F7]">
              <div className="border-b border-[#E5E7EB] px-5 py-3.5">
                <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#142B45]">
                  Newsletter
                </h2>
              </div>
              <ul className="divide-y divide-[#E5E7EB] bg-[#FFFFFF]">
                {NEWSLETTER_SECTIONS.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className="flex items-center justify-between px-5 py-3 text-sm font-medium text-[#252525] transition-colors hover:bg-[#F5F6F7] hover:text-[#142B45]"
                    >
                      <span>{item.title}</span>
                      <ChevronRight className="h-4 w-4 text-[#737373]" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
        </div>
      </main>
    </div>
  );
}
