import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/help")({
  beforeLoad: () => {
    throw redirect({ to: "/fest", replace: true, statusCode: 308 });
  },
});
