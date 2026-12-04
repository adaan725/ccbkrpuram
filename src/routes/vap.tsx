import { createFileRoute } from "@tanstack/react-router";
import { CollegeLayout } from "@/components/college-chrome";

export const Route = createFileRoute("/vap")({
  head: () => ({
    meta: [
      { title: "Value Added Program — Cambridge College KR Puram" },
      { name: "description", content: "Value Added Program at Cambridge College, KR Puram, Bengaluru." },
      { property: "og:title", content: "Value Added Program — Cambridge College KR Puram" },
      { property: "og:type", content: "website" },
      { name: "theme-color", content: "#0F294A" },
    ],
  }),
  component: VapPage,
});

function VapPage() {
  return <CollegeLayout />;
}
