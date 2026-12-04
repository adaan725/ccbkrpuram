import { readFileSync } from "node:fs";
import { QueryClient } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
  rootRouteId,
} from "@tanstack/react-router";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CollegeLayout } from "@/components/college-chrome";
import { HomepageHeader, HomepageFooter } from "@/components/homepage-chrome";
import type { FestSettings } from "@/lib/queries";
import { Route as JournalNewsletterRoute } from "@/routes/journal-newsletter";
import { routeTree } from "@/routeTree.gen";
import server from "@/server";

function createTestRouter(initialPath: string) {
  const JournalComponent = JournalNewsletterRoute.options.component!;
  const root = createRootRoute({ component: () => <Outlet /> });
  const home = createRoute({ getParentRoute: () => root, path: "/", component: () => <CollegeLayout /> });
  const conference = createRoute({
    getParentRoute: () => root,
    path: "/conference",
    component: () => <CollegeLayout />,
  });
  const vap = createRoute({ getParentRoute: () => root, path: "/vap", component: () => <CollegeLayout /> });
  const fest = createRoute({
    getParentRoute: () => root,
    path: "/fest",
    component: () => <div data-testid="fest-page">INARA 2026</div>,
  });
  const journalNewsletter = createRoute({
    getParentRoute: () => root,
    path: "/journal-newsletter",
    component: () => <JournalComponent />,
  });

  return createRouter({
    routeTree: root.addChildren([home, conference, vap, fest, journalNewsletter]),
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });
}

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it.each([
    "/",
    "/conference",
    "/vap",
    "/fest",
    "/journal-newsletter",
    "/events",
    "/wall-of-fame",
    "/dj",
    "/band",
    "/guest",
  ])("matches a page for %s instead of falling back to not found", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes(path);

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});

describe("Institutional layout and navigation", () => {
  it("renders Cambridge College KR Puram branding, exact four nav items, mobile menu, and blank main area", async () => {
    const router = createTestRouter("/");
    await router.load();
    const { container } = render(<RouterProvider router={router} />);

    expect(screen.getByText("Cambridge College")).toBeInTheDocument();
    expect(screen.getByText("KR Puram")).toBeInTheDocument();

    const desktopNav = screen.getByRole("navigation", { name: "Primary navigation" });
    const desktopLinks = Array.from(desktopNav.querySelectorAll("a"));
    expect(desktopLinks.map((a) => a.textContent?.trim())).toEqual([
      "International Conference",
      "Value Added Program",
      "Fest",
      "Journal & Newsletter",
    ]);
    expect(desktopLinks.map((a) => a.getAttribute("href"))).toEqual([
      "/conference",
      "/vap",
      "/fest",
      "/journal-newsletter",
    ]);

    const toggle = screen.getByRole("button", { name: "Open navigation menu" });
    fireEvent.click(toggle);
    const mobileNav = screen.getByRole("navigation", { name: "Mobile navigation" });
    const mobileLinks = Array.from(mobileNav.querySelectorAll("a"));
    expect(mobileLinks.map((a) => a.textContent?.trim())).toEqual([
      "International Conference",
      "Value Added Program",
      "Fest",
      "Journal & Newsletter",
    ]);
    expect(mobileLinks.map((a) => a.getAttribute("href"))).toEqual([
      "/conference",
      "/vap",
      "/fest",
      "/journal-newsletter",
    ]);

    const main = container.querySelector("main");
    expect(main).not.toBeNull();
    expect(main?.textContent?.trim()).toBe("");
    expect(main?.children.length).toBe(0);
  });

  it("renders blank content area with CollegeLayout on /conference and /vap", async () => {
    for (const path of ["/conference", "/vap"]) {
      const router = createTestRouter(path);
      await router.load();
      const { container, unmount } = render(<RouterProvider router={router} />);

      expect(container.querySelector(".college-shell")).not.toBeNull();
      expect(screen.getByRole("navigation", { name: "Primary navigation" })).toBeInTheDocument();
      expect(container.querySelector("main")?.textContent?.trim()).toBe("");
      expect(container.querySelector("main")?.children.length).toBe(0);
      unmount();
    }
  });

  it("renders Journal & Newsletter secondary navigation, info links, and newsletter sections", async () => {
    const router = createTestRouter("/journal-newsletter");
    await router.load();
    const { container } = render(<RouterProvider router={router} />);

    const secondaryNav = screen.getByRole("navigation", { name: "Journal navigation" });
    const secondaryLinks = Array.from(secondaryNav.querySelectorAll("a"));
    expect(secondaryLinks.map((a) => a.textContent?.trim())).toEqual([
      "Home",
      "About",
      "Current Issue",
      "Archives",
      "Submit Article",
      "Publisher",
      "Contact",
      "Gallery",
    ]);

    const journalInfoNav = screen.getByRole("navigation", { name: "Journal information navigation" });
    const infoLinks = Array.from(journalInfoNav.querySelectorAll("a"));
    expect(infoLinks.map((a) => a.textContent?.trim())).toEqual([
      "Editorial Advisory Board",
      "Aim & Scope",
      "Author Guidelines",
      "Ethics Policy",
    ]);
    expect(infoLinks.map((a) => a.getAttribute("href"))).toEqual([
      "#editorial-advisory-board",
      "#aim-and-scope",
      "#author-guidelines",
      "#ethics-policy",
    ]);

    for (const id of [
      "editorial-advisory-board",
      "aim-and-scope",
      "author-guidelines",
      "ethics-policy",
      "latest-newsletter",
      "previous-newsletter-archives",
      "newsletter-publications",
    ]) {
      expect(container.querySelector(`#${id}`)).not.toBeNull();
    }
  });

  it("renders Fest chrome without emojis and keeps institutional theme classes", async () => {
    const sampleSettings: FestSettings = {
      fest_name: "INARA 2026",
      logo_url: "",
      tagline: "POWER TO CREATE",
      college_name: "Cambridge College",
      organizer: "Student Council",
      venue: "KR Puram, Bengaluru",
      contact_email: "inara@ccbkrpuram.in",
      contact_phone: "+91 00000 00000",
      page_content: {},
    };
    const root = createRootRoute({ component: () => <Outlet /> });
    const festRoute = createRoute({
      getParentRoute: () => root,
      path: "/fest",
      component: () => (
        <div className="inara-home">
          <HomepageHeader settings={sampleSettings} />
          <HomepageFooter settings={sampleSettings} />
        </div>
      ),
    });
    const router = createRouter({
      routeTree: root.addChildren([festRoute]),
      history: createMemoryHistory({ initialEntries: ["/fest"] }),
    });
    await router.load();
    const { container } = render(<RouterProvider router={router} />);

    expect(screen.getByRole("navigation", { name: "Fest section navigation" })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/[🎧🎸✨🏆]/u);
    const festSource = readFileSync("src/routes/fest.tsx", "utf8");
    expect(festSource).not.toMatch(/bg-gradient-to|backdrop-blur|[🎧🎸✨🏆]/u);
  });
});

describe("Retired participant services", () => {
  it.each([
    ["POST", "/api/public/payment-proof"],
    ["POST", "/api/public/student-id"],
    ["GET", "/api/public/ticket-pdf?token=old-ticket"],
  ])("returns Gone for %s %s", async (method, path) => {
    const response = await server.fetch(new Request(`https://ccbkrpuram.in${path}`, { method }), undefined, undefined);
    expect(response.status).toBe(410);
  });
});

// Students must never be handed a way into the organiser area: the only entry is the
// long-press on the homepage logo, so no student-facing page may link to it.
describe("Organiser area stays hidden from students", () => {
  const studentPages = [
    "src/components/college-chrome.tsx",
    "src/components/site-chrome.tsx",
    "src/components/homepage-chrome.tsx",
    "src/routes/index.tsx",
    "src/routes/conference.tsx",
    "src/routes/vap.tsx",
    "src/routes/fest.tsx",
    "src/routes/journal-newsletter.tsx",
  ];
  const organiserPath = /"(?:\/(?:admin-login|admin|auth|scan|organisers))(?:\/|"|$)/;

  for (const file of studentPages) {
    it(`${file} links nowhere in the organiser area`, () => {
      const source = readFileSync(file, "utf8");
      expect(organiserPath.test(source)).toBe(false);
    });
  }
});
