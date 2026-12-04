import { createFileRoute } from "@tanstack/react-router";
import { CollegeLayout } from "@/components/college-chrome";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Cambridge College KR Puram" },
      { name: "description", content: "Official website of Cambridge College, KR Puram, Bengaluru." },
      { property: "og:title", content: "Cambridge College KR Puram" },
      { property: "og:description", content: "Official website of Cambridge College, KR Puram, Bengaluru." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://ccbkrpuram.in/" },
      { name: "theme-color", content: "#142B45" },
    ],
    links: [{ rel: "canonical", href: "https://ccbkrpuram.in/" }],
  }),
  component: CollegeHomePage,
});

function CollegeHomePage() {
  return <CollegeLayout />;
}
