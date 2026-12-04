import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";

const NAV_ITEMS = [
  { label: "International Conference", to: "/conference" },
  { label: "Value Added Program", to: "/vap" },
  { label: "Fest", to: "/fest" },
  { label: "Journal & Newsletter", to: "/journal-newsletter" },
] as const;

export function CollegeHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-t-[3px] border-t-[#142B45] border-b border-b-[#E5E7EB] bg-[#FFFFFF]">
      <div className="mx-auto flex h-[76px] max-w-[1200px] items-center justify-between gap-8 px-5 sm:px-8">
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="flex shrink-0 flex-col text-left transition-opacity hover:opacity-90"
        >
          <span className="text-[18px] font-semibold leading-snug tracking-[-0.02em] text-[#142B45] sm:text-[20px]">
            Cambridge College
          </span>
          <span className="mt-0.5 text-[11px] font-medium uppercase leading-none tracking-[0.14em] text-[#737373]">
            KR Puram
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center md:flex md:gap-5 lg:gap-8">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="whitespace-nowrap border-b-2 py-2 text-[14px] leading-none tracking-[0.005em] transition-colors duration-150"
              inactiveProps={{
                className:
                  "border-transparent font-medium text-[#252525] hover:border-[#142B45]/40 hover:text-[#142B45]",
              }}
              activeProps={{
                className: "border-[#142B45] font-semibold text-[#142B45]",
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <button
          type="button"
          className="-mr-2 inline-flex h-10 w-10 items-center justify-center text-[#252525] transition-colors hover:text-[#142B45] md:hidden"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="college-mobile-nav"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? <X className="h-5 w-5 stroke-[1.75]" /> : <Menu className="h-5 w-5 stroke-[1.75]" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <nav
          id="college-mobile-nav"
          aria-label="Mobile navigation"
          className="border-t border-[#E5E7EB] bg-[#FFFFFF] md:hidden"
        >
          <div className="mx-auto flex max-w-[1200px] flex-col divide-y divide-[#E5E7EB]">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-5 py-3.5 text-[15px] transition-colors sm:px-8"
                inactiveProps={{
                  className: "font-medium text-[#252525] hover:bg-[#F5F6F7] hover:text-[#142B45]",
                }}
                activeProps={{
                  className: "bg-[#F5F6F7] font-semibold text-[#142B45]",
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
    <div className="college-shell flex min-h-screen flex-col bg-[#FFFFFF] text-[#252525]">
      <CollegeHeader />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-12 sm:px-8 sm:py-16">{children}</main>
    </div>
  );
}
