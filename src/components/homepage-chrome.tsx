import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import type { FestSettings } from "@/lib/queries";
import logoAsset from "@/assets/inara_logo.png.asset.json";

export function HomepageHeader({ settings }: { settings: FestSettings }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-b border-[#E5E7EB] bg-[#F5F6F7]">
      <div className="mx-auto flex min-h-12 max-w-[1200px] items-center justify-between gap-4 px-5 py-2 sm:px-8">
        <Link
          to="/fest"
          aria-label="INARA 2026 section home"
          className="flex shrink-0 items-center gap-2.5 select-none"
        >
          <span className="inline-flex h-8 items-center justify-center rounded-sm bg-[#142B45] px-2 py-1">
            <img
              src={settings.logo_url || logoAsset.url}
              alt="INARA 2026"
              className="h-5 w-auto object-contain"
            />
          </span>
          <span className="text-[13px] font-semibold tracking-tight text-[#142B45]">INARA 2026</span>
        </Link>

        <nav aria-label="Fest section navigation" className="hidden items-center gap-6 text-[13px] font-medium lg:flex">
          <a href="#home" className="text-[#252525] transition-colors hover:text-[#142B45]">
            Overview
          </a>
          <Link to="/dj" className="text-[#252525] transition-colors hover:text-[#142B45]">
            DJ Night
          </Link>
          <Link to="/band" className="text-[#252525] transition-colors hover:text-[#142B45]">
            Live Band
          </Link>
          <Link to="/guest" className="text-[#252525] transition-colors hover:text-[#142B45]">
            Guests
          </Link>
          <a href="#about" className="text-[#252525] transition-colors hover:text-[#142B45]">
            About the Fest
          </a>
          <a href="#core-committee" className="text-[#252525] transition-colors hover:text-[#142B45]">
            Core Committee
          </a>
          <a href="#contact" className="text-[#252525] transition-colors hover:text-[#142B45]">
            Contact
          </a>
          <Link to="/wall-of-fame" className="font-semibold text-[#142B45] transition-colors hover:underline underline-offset-4">
            Wall of Fame
          </Link>
        </nav>

        <button
          type="button"
          className="-mr-2 inline-flex h-9 w-9 items-center justify-center text-[#252525] transition-colors hover:text-[#142B45] lg:hidden"
          aria-label={open ? "Close fest navigation" : "Open fest navigation"}
          aria-expanded={open}
          aria-controls="homepage-mobile-menu"
          onClick={() => setOpen(!open)}
        >
          {open ? <X className="h-4 w-4 stroke-[1.75]" /> : <Menu className="h-4 w-4 stroke-[1.75]" />}
        </button>
      </div>

      {open && (
        <nav
          id="homepage-mobile-menu"
          aria-label="Mobile fest navigation"
          className="border-t border-[#E5E7EB] bg-[#FFFFFF] lg:hidden"
        >
          <div className="mx-auto flex max-w-[1200px] flex-col divide-y divide-[#E5E7EB]">
            <a
              href="#home"
              onClick={() => setOpen(false)}
              className="px-5 py-3 text-sm font-medium text-[#252525] transition-colors hover:bg-[#F5F6F7] hover:text-[#142B45] sm:px-8"
            >
              Overview
            </a>
            <Link
              to="/dj"
              onClick={() => setOpen(false)}
              className="px-5 py-3 text-sm font-medium text-[#252525] transition-colors hover:bg-[#F5F6F7] hover:text-[#142B45] sm:px-8"
            >
              DJ Night
            </Link>
            <Link
              to="/band"
              onClick={() => setOpen(false)}
              className="px-5 py-3 text-sm font-medium text-[#252525] transition-colors hover:bg-[#F5F6F7] hover:text-[#142B45] sm:px-8"
            >
              Live Band
            </Link>
            <Link
              to="/guest"
              onClick={() => setOpen(false)}
              className="px-5 py-3 text-sm font-medium text-[#252525] transition-colors hover:bg-[#F5F6F7] hover:text-[#142B45] sm:px-8"
            >
              Special Guests
            </Link>
            <a
              href="#about"
              onClick={() => setOpen(false)}
              className="px-5 py-3 text-sm font-medium text-[#252525] transition-colors hover:bg-[#F5F6F7] hover:text-[#142B45] sm:px-8"
            >
              About the Fest
            </a>
            <a
              href="#core-committee"
              onClick={() => setOpen(false)}
              className="px-5 py-3 text-sm font-medium text-[#252525] transition-colors hover:bg-[#F5F6F7] hover:text-[#142B45] sm:px-8"
            >
              Core Committee
            </a>
            <a
              href="#contact"
              onClick={() => setOpen(false)}
              className="px-5 py-3 text-sm font-medium text-[#252525] transition-colors hover:bg-[#F5F6F7] hover:text-[#142B45] sm:px-8"
            >
              Contact
            </a>
            <Link
              to="/wall-of-fame"
              onClick={() => setOpen(false)}
              className="px-5 py-3 text-sm font-semibold text-[#142B45] transition-colors hover:bg-[#F5F6F7] sm:px-8"
            >
              Wall of Fame
            </Link>
          </div>
        </nav>
      )}
    </div>
  );
}

export function HomepageFooter({ settings }: { settings: FestSettings }) {
  return (
    <footer className="border-t border-[#E5E7EB] bg-[#FFFFFF] text-[#252525]">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 items-center justify-center rounded-sm bg-[#142B45] px-3 py-1.5">
              <img
                src={settings.logo_url || logoAsset.url}
                alt="INARA 2026"
                className="h-7 w-auto object-contain"
              />
            </span>
            <span className="text-base font-semibold tracking-tight text-[#142B45]">INARA 2026</span>
          </div>
          <p className="mt-4 text-sm font-semibold tracking-wide text-[#142B45]">POWER TO CREATE</p>
          <p className="mt-1.5 text-sm text-[#737373]">{settings.college_name}</p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#142B45]">Explore INARA</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-[#737373]">
            <li>
              <a href="#about" className="transition-colors hover:text-[#142B45]">
                About the Fest
              </a>
            </li>
            <li>
              <a href="#core-committee" className="transition-colors hover:text-[#142B45]">
                Core Committee
              </a>
            </li>
            <li>
              <Link to="/dj" className="transition-colors hover:text-[#142B45]">
                DJ Night
              </Link>
            </li>
            <li>
              <Link to="/band" className="transition-colors hover:text-[#142B45]">
                Live Band
              </Link>
            </li>
            <li>
              <Link to="/guest" className="transition-colors hover:text-[#142B45]">
                Special Guests
              </Link>
            </li>
            <li>
              <Link to="/events" className="transition-colors hover:text-[#142B45]">
                Event Archive
              </Link>
            </li>
            <li>
              <Link to="/wall-of-fame" className="transition-colors hover:text-[#142B45]">
                Wall of Fame
              </Link>
            </li>
            <li>
              <a href="#contact" className="transition-colors hover:text-[#142B45]">
                Contact
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#E5E7EB]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-3 px-5 py-5 text-xs text-[#737373] sm:px-8">
          <p>© 2026 INARA · {settings.college_name}</p>
          <p>Creativity. Culture. Competition.</p>
        </div>
      </div>
    </footer>
  );
}
