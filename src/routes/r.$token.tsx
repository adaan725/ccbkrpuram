import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/r/$token")({
  beforeLoad: () => {
    throw redirect({ to: "/events", replace: true, statusCode: 308 });
  },
});
