/** Client-safe: which seeded locations are playable, and which scene art drives them. Contains no puzzle data. */
export type SceneId = "nocturne" | "verdant" | "abyss" | "mini";
export const EXPERIENCE_LOCATIONS: Record<string, { world: string; scene: SceneId }> = {
  "last-train-station": { world: "nocturne", scene: "nocturne" },
  "glass-greenhouse": { world: "verdant", scene: "verdant" },
  "deep-signal-chamber": { world: "abyss", scene: "abyss" },
  "observatory-09": { world: "nocturne", scene: "mini" },
  "silent-market": { world: "nocturne", scene: "mini" },
  "underground-archive": { world: "nocturne", scene: "mini" },
  "solar-gardens": { world: "verdant", scene: "mini" },
  "root-cathedral": { world: "verdant", scene: "mini" },
  "forgotten-library": { world: "verdant", scene: "mini" },
  "submerged-transit-hub": { world: "abyss", scene: "mini" },
  "flooded-observatory": { world: "abyss", scene: "mini" },
  "lighthouse-below": { world: "abyss", scene: "mini" },
};
export const experienceFor = (worldSlug: string, locSlug: string, isSystem: boolean) => {
  const e = isSystem ? EXPERIENCE_LOCATIONS[locSlug] : undefined;
  return e && e.world === worldSlug ? e : undefined;
};
