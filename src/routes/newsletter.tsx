import { createFileRoute } from "@tanstack/react-router";
import { institutionalRouteOptions } from "@/components/institutional-page";

export const Route = createFileRoute("/newsletter")(institutionalRouteOptions("newsletter"));
