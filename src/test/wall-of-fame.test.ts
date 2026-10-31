import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { winnerSchema, getPositionBadgeStyle } from "@/lib/winners";

describe("Wall of Fame winner schema", () => {
  it("validates a complete winner entry with defaults", () => {
    const res = winnerSchema.safeParse({
      event_name: "Solo Dance",
      position: "1st Place",
      winner_name: "Rahul Sharma",
      college_name: "Cambridge Institute of Technology",
      prize: "₹5,000 + Trophy",
      description: "Classical fusion performance",
      photo_url: "https://example.com/photo.jpg",
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.sort_order).toBe(1);
      expect(res.data.is_published).toBe(true);
      expect(res.data.winner_name).toBe("Rahul Sharma");
      expect(res.data.event_name).toBe("Solo Dance");
    }
  });

  it("requires event_name, position, and winner_name", () => {
    const missingName = winnerSchema.safeParse({
      event_name: "Cricket",
      position: "Winner",
      winner_name: "",
    });
    expect(missingName.success).toBe(false);

    const missingEvent = winnerSchema.safeParse({
      event_name: "   ",
      position: "Winner",
      winner_name: "Team Alpha",
    });
    expect(missingEvent.success).toBe(false);
  });

  it("handles team members and optional fields gracefully", () => {
    const team = winnerSchema.safeParse({
      event_name: "Group Dance",
      position: "2nd Place",
      sort_order: 2,
      winner_name: "The Rhythm Crew",
      team_members: "Rahul, Anita, Sneha, Vicky",
      college_name: "MVJ College of Engineering",
      prize: "₹3,000",
      photo_url: "",
    });

    expect(team.success).toBe(true);
    if (team.success) {
      expect(team.data.team_members).toBe("Rahul, Anita, Sneha, Vicky");
      expect(team.data.sort_order).toBe(2);
    }
  });
});

describe("Position badge styling", () => {
  it("assigns Gold badge and medal to 1st place / winner positions", () => {
    expect(getPositionBadgeStyle("1st Place").icon).toBe("🥇");
    expect(getPositionBadgeStyle("Winner").icon).toBe("🥇");
    expect(getPositionBadgeStyle("Gold Medal").icon).toBe("🥇");
  });

  it("assigns Silver badge and medal to 2nd place / runner up positions", () => {
    expect(getPositionBadgeStyle("2nd Place").icon).toBe("🥈");
    expect(getPositionBadgeStyle("Runner Up").icon).toBe("🥈");
    expect(getPositionBadgeStyle("Silver").icon).toBe("🥈");
  });

  it("assigns Bronze badge and medal to 3rd place positions", () => {
    expect(getPositionBadgeStyle("3rd Place").icon).toBe("🥉");
    expect(getPositionBadgeStyle("Bronze").icon).toBe("🥉");
  });

  it("assigns neutral celebratory badge to other positions", () => {
    expect(getPositionBadgeStyle("Special Mention").icon).toBe("🎖️");
    expect(getPositionBadgeStyle("Best Bowler").icon).toBe("🎖️");
  });
});

describe("Wall of Fame public isolation", () => {
  it("wall-of-fame.tsx contains no links to organiser or admin areas", () => {
    const source = readFileSync("src/routes/wall-of-fame.tsx", "utf8");
    const organiserPath = /"(?:\/(?:admin-login|admin|auth|scan|organisers))(?:\/|"|$)/;
    expect(organiserPath.test(source)).toBe(false);
  });
});
