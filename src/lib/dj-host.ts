import { z } from "zod";

export const storyBlockSchema = z.object({
  id: z.string().min(1).default(() => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2))),
  photo_url: z.string().trim().default(""),
  description: z.string().trim().max(5000).optional().default(""),
});

export type StoryBlock = z.infer<typeof storyBlockSchema>;

export const djHostSchema = z.object({
  id: z.string().uuid().optional(),
  category: z.string().trim().min(1).max(50).default("DJ"),
  slug: z.string().trim().min(1, "Slug is required").max(80),
  name: z.string().trim().min(1, "Name is required").max(140),

  // Homepage Native Section Fields
  eyebrow: z.string().trim().max(140).default(""),
  heading: z.string().trim().max(200).default(""),
  tagline: z.string().trim().max(300).default(""),
  description: z.string().trim().max(4000).default(""),

  // Inside Dedicated Page Fields (/dj and /band)
  inside_eyebrow: z.string().trim().max(140).default(""),
  inside_heading: z.string().trim().max(200).default(""),
  inside_intro: z.string().trim().max(4000).default(""),

  // Event & Venue Info
  performance_date: z.string().trim().max(100).default(""),
  performance_time: z.string().trim().max(100).default(""),
  stage_venue: z.string().trim().max(140).default(""),
  badge: z.string().trim().max(80).default(""),
  social_url: z.string().trim().max(500).default(""),

  // Card Image & Story Feed
  card_photo_url: z.string().trim().max(1000).default(""),
  story_blocks: z.array(storyBlockSchema).default([]),

  // Controls
  sort_order: z.number().int().min(0).max(9999).default(1),
  is_published: z.boolean().default(true),
});

export type DjHost = z.infer<typeof djHostSchema> & {
  id: string;
  created_at: string;
  updated_at: string;
};

export function getCategoryTheme(category: string) {
  const c = category.toUpperCase().trim();
  if (c.includes("BAND") || c.includes("ROCK") || c.includes("LIVE")) {
    return {
      label: "Live Band",
      icon: "🎸",
      badgeClass: "border-amber-400/40 bg-amber-500/15 text-amber-300",
      accentBorder: "border-amber-500/30 hover:border-amber-400/60 shadow-[0_0_20px_rgba(245,158,11,0.08)]",
      gradientBg: "from-amber-500/10 via-card to-amber-500/5",
      accentText: "text-amber-400",
      targetPath: "/band",
    };
  }
  if (c.includes("GUEST") || c.includes("CELEB") || c.includes("STAR")) {
    return {
      label: "Special Guest",
      icon: "✨",
      badgeClass: "border-purple-400/40 bg-purple-500/15 text-purple-300",
      accentBorder: "border-purple-500/30 hover:border-purple-400/60 shadow-[0_0_20px_rgba(168,85,247,0.08)]",
      gradientBg: "from-purple-500/10 via-card to-purple-500/5",
      accentText: "text-purple-400",
      targetPath: "/guest",
    };
  }
  if (c.includes("HOST") || c.includes("EMCEE") || c.includes("MC")) {
    return {
      label: "Show Host & MC",
      icon: "🎤",
      badgeClass: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",
      accentBorder: "border-emerald-500/30 hover:border-emerald-400/60 shadow-[0_0_20px_rgba(16,185,129,0.08)]",
      gradientBg: "from-emerald-500/10 via-card to-emerald-500/5",
      accentText: "text-emerald-400",
      targetPath: "/dj-host",
    };
  }
  // Default to DJ
  return {
    label: "DJ Night",
    icon: "🎧",
    badgeClass: "border-cyan-400/40 bg-cyan-500/15 text-cyan-300",
    accentBorder: "border-cyan-500/30 hover:border-cyan-400/60 shadow-[0_0_20px_rgba(6,182,212,0.08)]",
    gradientBg: "from-cyan-500/10 via-card to-cyan-500/5",
    accentText: "text-cyan-400",
    targetPath: "/dj",
  };
}
