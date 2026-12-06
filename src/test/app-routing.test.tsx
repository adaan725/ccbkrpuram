import { readFileSync } from "node:fs";
import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import server from "@/server";
import { sectionNames, institutionalSections, detectAttachmentType } from "@/lib/institutional-sections";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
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

describe("Institutional sections", () => {
  it("has independent, directly accessible routes in the navigation order", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(sectionNames).toEqual(["international-conference", "journal", "newsletter", "value-added-courses", "fest"]);
    for (const section of sectionNames) {
      expect(router.matchRoutes(`/${section}`).at(-1)?.routeId).toBe(`/${section}`);
    }
    expect(institutionalSections.journal.topics).not.toContain("Latest Edition");
  });

  it("rejects an HTML payload even when it is presented as an attachment", () => {
    const encode = (value: string) => new TextEncoder().encode(value);
    expect(detectAttachmentType(encode("<html>"))).toBeUndefined();
    expect(detectAttachmentType(encode("%PDF-1.7"))).toBe("application/pdf");
  });
});

// Students must never be handed a way into the organiser area: the only entry is the
// long-press on the homepage logo, so no student-facing page may link to it.
describe("Organiser area stays hidden from students", () => {
  const studentPages = [
    "src/components/site-chrome.tsx",
    "src/components/homepage-chrome.tsx",
    "src/routes/index.tsx",
  ];
  const organiserPath = /"(?:\/(?:admin-login|admin|auth|scan|organisers))(?:\/|"|$)/;

  for (const file of studentPages) {
    it(`${file} links nowhere in the organiser area`, () => {
      const source = readFileSync(file, "utf8");
      expect(organiserPath.test(source)).toBe(false);
    });
  }
});
