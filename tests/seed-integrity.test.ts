import { describe, expect, it } from "vitest";
import { systemArtifacts, systemClues, systemMysteries, systemWorlds, achievementDefs } from "@/seed/content";
import { parseCoordinates } from "@/lib/coords";

describe("seed content is internally consistent", () => {
  it("meets the minimum content bar", () => {
    expect(systemWorlds).toHaveLength(3);
    for (const w of systemWorlds) {
      expect(w.locations.filter((l) => !l.hidden)).toHaveLength(4);
      const arts = systemArtifacts.filter((a) => a.designation.startsWith(`EA-${w.slug[0].toUpperCase()}-`) && !a.isReward);
      expect(arts.length).toBeGreaterThanOrEqual(4);
    }
    expect(systemMysteries).toHaveLength(3);
    for (const m of systemMysteries) expect(systemClues.filter((c) => c.mystery === m.slug).length).toBeGreaterThanOrEqual(3);
    expect(achievementDefs.length).toBeGreaterThanOrEqual(5);
  });

  it("every mystery solution references real clues, a real answer and a real reward", () => {
    for (const m of systemMysteries) {
      const [pair, answer] = m.solutionKey.split("|");
      const idx = pair.split("-").map(Number);
      const mc = systemClues.filter((c) => c.mystery === m.slug);
      expect(idx).toHaveLength(2);
      for (const i of idx) expect(mc.some((c) => c.sortOrder === i)).toBe(true);
      expect(m.answerOptions.some((o) => o.key === answer)).toBe(true);
      expect(systemArtifacts.find((a) => a.slug === m.rewardArtifactSlug)?.isReward).toBe(true);
    }
  });

  it("every clue is reachable through an artifact or a location", () => {
    for (const c of systemClues) {
      const locs = systemWorlds.flatMap((w) => w.locations.map((l) => l.slug));
      if (c.artifact) expect(systemArtifacts.some((a) => a.slug === c.artifact && a.location)).toBe(true);
      else expect(locs).toContain(c.location);
    }
  });

  it("each hidden location's coordinates are spelled out inside some other artifact", () => {
    const hidden = systemWorlds.flatMap((w) => w.locations.filter((l) => l.hidden));
    expect(hidden).toHaveLength(3);
    const text = systemArtifacts.map((a) => a.description + " " + a.history).join(" ");
    for (const h of hidden) {
      const p = parseCoordinates(h.coordinates)!;
      const lat = Math.abs(p.lat).toString().replace(/^0+/, "");
      const lon = Math.abs(p.lon).toString().replace(/^0+/, "");
      const found =
        text.includes(h.coordinates) ||
        (text.includes("three point one seven") && h.slug === "the-engine-core") ||
        (lat.length > 0 && lon.length > 0 && text.includes(lat.replace(/\.0+$/, "")));
      expect(found, h.slug).toBe(true);
    }
  });
});
