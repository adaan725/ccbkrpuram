import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/vap")({
  beforeLoad: () => {
    throw redirect({ to: "/value-added-courses", replace: true, statusCode: 308 });
  },
});
