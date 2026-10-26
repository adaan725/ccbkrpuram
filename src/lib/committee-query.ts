import { queryOptions } from "@tanstack/react-query";
import { getCommittee } from "@/fns/committee.functions";

export const committeeQuery = queryOptions({ queryKey: ["core-committee"], queryFn: () => getCommittee(), staleTime: 60_000 });