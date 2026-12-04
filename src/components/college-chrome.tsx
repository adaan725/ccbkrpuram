import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";

const NAV_ITEMS = [
  { label: "International Conference", to: "/conference" },
  { label: "Value Added Program", to: "/vap" },
  { label: "Fest", to: "/fest" },
] as const;

export function CollegeHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-t-[3px] border-t-[#0F294A] border-b border-b-slate-200 bg-white">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="group flex shrink-0 items-center gap-3.5 text-left"
        >
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-[#0F294A] text-sm font-bold tracking-wider text-white transition-colors group-hover:bg-[#173A66]"
          >
            CC
          </span>
          <span className="flex flex-col">
            <span className="text-base font-semibold tracking-tight text-[#0F294A] sm:text-lg">
              Cambridge College
            </span>
            <span className="text-xs font-medium tracking-wide text-slate-600">KR Puram</span>
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex lg:gap-2">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="relative rounded-sm px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-[#0F294A]"
              activeProps={{
                className:
                  "relative rounded-sm px-3.5 py-2 text-sm font-semibold text-[#0F294A] after:absolute after:inset-x-3.5 after:bottom-0 after:h-0.5 after:bg-[#0F294A]",
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-[#0F294A] md:hidden"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="college-mobile-nav"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <nav
          id="college-mobile-nav"
          aria-label="Mobile navigation"
          className="border-t border-slate-200 bg-white px-4 py-3 md:hidden"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-sm px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-[#0F294A]"
                activeProps={{
                  className:
                    "rounded-sm border-l-2 border-[#0F294A] bg-slate-50 px-3 py-2.5 text-sm font-semibold text-[#0F294A]",
                }}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}

export function CollegeLayout({ children }: { children?: ReactNode }) {
  return (
    <div className="college-shell flex min-h-screen flex-col bg-white text-slate-900">
      <CollegeHeader />
      <main className="flex-1 bg-white">{children}</main>
    </div>
  );
}
