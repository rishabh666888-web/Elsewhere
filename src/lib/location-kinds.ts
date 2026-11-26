export type SceneKind = "platform" | "dome" | "market" | "vault" | "cathedral" | "greenhouse" | "garden" | "beacon" | "seam" | "generic";

const MAP: Record<string, SceneKind> = {
  "last-train-station": "platform", "submerged-transit-hub": "platform",
  "observatory-09": "dome", "flooded-observatory": "dome",
  "silent-market": "market",
  "underground-archive": "vault", "forgotten-library": "vault", "deep-signal-chamber": "vault",
  "root-cathedral": "cathedral", "glass-greenhouse": "greenhouse", "solar-gardens": "garden",
  "lighthouse-below": "beacon",
  "sub-level-zero": "seam", "the-seam-orchard": "seam", "the-engine-core": "seam",
};
export const sceneKindFor = (slug: string, isSystem: boolean): SceneKind => (isSystem ? MAP[slug] ?? "generic" : "generic");

/** Where interactive objects sit in each scene (percent of the viewport). */
export const ANCHORS: Record<SceneKind, [number, number][]> = {
  platform: [[24, 64], [70, 56], [47, 44], [86, 74]],
  dome: [[30, 68], [72, 60], [52, 38], [15, 50]],
  market: [[22, 58], [60, 64], [80, 48], [42, 42]],
  vault: [[26, 54], [74, 52], [50, 70], [50, 36]],
  cathedral: [[28, 68], [70, 66], [50, 40], [84, 50]],
  greenhouse: [[26, 66], [72, 62], [50, 38], [14, 48]],
  garden: [[24, 70], [66, 64], [48, 44], [84, 52]],
  beacon: [[24, 70], [64, 76], [76, 38], [44, 52]],
  seam: [[50, 54], [26, 70], [76, 68], [50, 28]],
  generic: [[30, 60], [66, 56], [48, 40], [80, 70]],
};
