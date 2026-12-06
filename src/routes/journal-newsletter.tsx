import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/journal-newsletter")({
  beforeLoad: () => {
    throw redirect({ to: "/journal", replace: true, statusCode: 308 });
  },
});
