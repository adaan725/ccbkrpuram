import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/conference")({
  beforeLoad: () => {
    throw redirect({ to: "/international-conference", replace: true, statusCode: 308 });
  },
});
