import { queryOptions } from "@tanstack/react-query";
import { getFestData, getWallOfFame } from "@/fns/public.functions";

export const festQuery = queryOptions({
  queryKey: ["fest"],
  queryFn: () => getFestData(),
  staleTime: 60_000,
});

export const wallOfFameQuery = queryOptions({
  queryKey: ["wall-of-fame"],
  queryFn: () => getWallOfFame(),
  staleTime: 30_000,
});

export type WallOfFameData = Awaited<ReturnType<typeof getWallOfFame>>;
export type WallOfFameWinner = WallOfFameData[number];

export type FestData = Awaited<ReturnType<typeof getFestData>>;
export type FestEvent = FestData["events"][number];
export type FestSettings = FestData["settings"];

export const CATEGORY_LABEL: Record<string, string> = {
  CULTURAL: "Cultural",
  ART: "Art",
  MANAGEMENT: "Management",
  TECHNICAL: "Technical",
  SPORTS: "Sports",
};
