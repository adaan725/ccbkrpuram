import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { djHostSchema, storyBlockSchema, getCategoryTheme } from "@/lib/dj-host";

describe("DJ and Host Schema & Story Blocks", () => {
  it("validates a complete DJ act entry with defaults", () => {
    const res = djHostSchema.safeParse({
      category: "DJ",
      slug: "dj",
      name: "DJ NYK",
      eyebrow: "PRO NIGHT · ELECTRONIC & EDM",
      heading: "The DJ Night Experience",
      tagline: "Feel the bass & pulsating live beats",
      description: "Live high energy concert set.",
      inside_eyebrow: "CAMBRIDGE COLLEGE PRESENTS · INARA 2026",
      inside_heading: "DJ Night — The Stage & Sound",
      inside_intro: "Full story and stage moments.",
      performance_date: "Day 1 · Nov 14, 2026",
      performance_time: "7:30 PM onwards",
      stage_venue: "Main Open-Air Amphitheatre",
      badge: "PRO NIGHT HEADLINER",
      social_url: "https://instagram.com/djnyk",
      card_photo_url: "https://example.com/dj-card.jpg",
      story_blocks: [
        {
          id: "block-1",
          photo_url: "https://example.com/photo1.jpg",
          description: "DJ NYK hyping up the crowd during soundcheck.",
        },
        {
          id: "block-2",
          photo_url: "https://example.com/photo2.jpg",
          description: "", // Photo only mode!
        },
      ],
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.name).toBe("DJ NYK");
      expect(res.data.slug).toBe("dj");
      expect(res.data.sort_order).toBe(1);
      expect(res.data.is_published).toBe(true);
      expect(res.data.story_blocks).toHaveLength(2);
      expect(res.data.story_blocks[0].description).toBe("DJ NYK hyping up the crowd during soundcheck.");
      expect(res.data.story_blocks[1].description).toBe("");
    }
  });

  it("validates a Live Band act", () => {
    const res = djHostSchema.safeParse({
      category: "BAND",
      slug: "band",
      name: "The Local Train",
      heading: "The Live Band Concert",
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.category).toBe("BAND");
      expect(res.data.slug).toBe("band");
      expect(res.data.name).toBe("The Local Train");
      expect(res.data.story_blocks).toEqual([]);
    }
  });

  it("requires a name and a slug", () => {
    const missingName = djHostSchema.safeParse({
      category: "DJ",
      slug: "dj",
      name: "",
    });
    expect(missingName.success).toBe(false);

    const missingSlug = djHostSchema.safeParse({
      category: "DJ",
      slug: "",
      name: "Valid Name",
    });
    expect(missingSlug.success).toBe(false);
  });

  it("verifies storyBlockSchema supports photo-only and photo+description", () => {
    const photoWithDesc = storyBlockSchema.safeParse({
      photo_url: "https://example.com/pic1.jpg",
      description: "Amazing stage lighting",
    });
    expect(photoWithDesc.success).toBe(true);
    if (photoWithDesc.success) {
      expect(photoWithDesc.data.description).toBe("Amazing stage lighting");
    }

    const photoOnly = storyBlockSchema.safeParse({
      photo_url: "https://example.com/pic2.jpg",
    });
    expect(photoOnly.success).toBe(true);
    if (photoOnly.success) {
      expect(photoOnly.data.description).toBe("");
    }
  });

  it("returns appropriate theme styling for DJ, Band, Guest, and Host", () => {
    const djTheme = getCategoryTheme("DJ");
    expect(djTheme.icon).toBe("🎧");
    expect(djTheme.label).toBe("DJ Night");
    expect(djTheme.targetPath).toBe("/dj");

    const bandTheme = getCategoryTheme("BAND");
    expect(bandTheme.icon).toBe("🎸");
    expect(bandTheme.label).toBe("Live Band");
    expect(bandTheme.targetPath).toBe("/band");

    const guestTheme = getCategoryTheme("GUEST");
    expect(guestTheme.icon).toBe("✨");
    expect(guestTheme.label).toBe("Special Guest");
    expect(guestTheme.targetPath).toBe("/guest");

    const hostTheme = getCategoryTheme("HOST");
    expect(hostTheme.icon).toBe("🎤");
    expect(hostTheme.label).toBe("Show Host & MC");
  });

  it("ensures public routes (/dj, /band, /guest, /dj-host) contain no links to admin or staff areas", () => {
    const djSource = readFileSync("src/routes/dj.tsx", "utf8");
    const bandSource = readFileSync("src/routes/band.tsx", "utf8");
    const guestSource = readFileSync("src/routes/guest.tsx", "utf8");
    const djHostSource = readFileSync("src/routes/dj-host.tsx", "utf8");

    for (const source of [djSource, bandSource, guestSource, djHostSource]) {
      expect(source).not.toContain('to="/admin');
      expect(source).not.toContain('to="/scan');
      expect(source).not.toContain('to="/staff');
    }
  });
});
