import { z } from "zod";

export const winnerSchema = z.object({
  id: z.string().uuid().optional(),
  event_name: z.string().trim().min(1, "Event name is required").max(120),
  position: z.string().trim().min(1, "Position/rank is required").max(80),
  sort_order: z.number().int().min(0).max(9999).default(1),
  winner_name: z.string().trim().min(1, "Winner name is required").max(120),
  team_members: z.string().trim().max(500).optional().nullable(),
  college_name: z.string().trim().max(160).default(""),
  prize: z.string().trim().max(160).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  photo_url: z.string().trim().max(1000).default(""),
  is_published: z.boolean().default(true),
});

export type Winner = z.infer<typeof winnerSchema> & {
  id: string;
  created_at: string;
  updated_at: string;
};

export function getPositionBadgeStyle(position: string) {
  const p = position.toLowerCase();
  if (p.includes("1st") || p.includes("first") || p.includes("winner") || p.includes("gold") || p.includes("champion")) {
    return {
      badgeClass: "border-amber-400/40 bg-amber-500/15 text-amber-300 font-semibold",
      cardBorder: "border-amber-500/30 hover:border-amber-400/60 shadow-[0_0_15px_rgba(245,158,11,0.08)]",
      icon: "🥇",
    };
  }
  if (p.includes("2nd") || p.includes("second") || p.includes("silver") || p.includes("runner")) {
    return {
      badgeClass: "border-slate-300/40 bg-slate-300/15 text-slate-200 font-semibold",
      cardBorder: "border-slate-400/30 hover:border-slate-300/60 shadow-[0_0_15px_rgba(203,213,225,0.05)]",
      icon: "🥈",
    };
  }
  if (p.includes("3rd") || p.includes("third") || p.includes("bronze")) {
    return {
      badgeClass: "border-amber-700/40 bg-amber-800/15 text-amber-200 font-semibold",
      cardBorder: "border-amber-700/30 hover:border-amber-600/60",
      icon: "🥉",
    };
  }
  return {
    badgeClass: "border-primary/30 bg-primary/10 text-primary font-medium",
    cardBorder: "border-border hover:border-primary/40",
    icon: "🎖️",
  };
}
