import { readFileSync } from "node:fs";
import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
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
