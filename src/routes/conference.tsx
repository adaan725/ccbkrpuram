import { createFileRoute } from "@tanstack/react-router";
import { CollegeLayout } from "@/components/college-chrome";

export const Route = createFileRoute("/conference")({
  head: () => ({
    meta: [
      { title: "International Conference — Cambridge College KR Puram" },
      { name: "description", content: "International Conference at Cambridge College, KR Puram, Bengaluru." },
      { property: "og:title", content: "International Conference — Cambridge College KR Puram" },
      { property: "og:type", content: "website" },
      { name: "theme-color", content: "#0F294A" },
    ],
  }),
  component: ConferencePage,
});

function ConferencePage() {
  return <CollegeLayout />;
}
