import { rd, rngFor } from "./rng";

export const MAP_W = 1200;
export const MAP_H = 760;

export const riverY = (x: number) => rd(470 + 70 * Math.sin(x / 210 + 0.6) + (x - 600) * 0.08);
export const riverHalf = (x: number) => rd(26 + 8 * Math.sin(x / 90));

export type Block = { x: number; y: number; w: number; h: number; hgt: number; shade: number; seed: number; ruin: boolean };

/** Sites in map space (percent coordinates come from the seeded locations, which share one geography). */
export const SITES = [
  { slot: "A", x: 18, y: 64 }, { slot: "B", x: 54, y: 22 }, { slot: "C", x: 76, y: 58 }, { slot: "D", x: 38, y: 82 }, { slot: "E", x: 90, y: 88 },
] as const;
export const sitePx = (s: { x: number; y: number }) => ({ x: (s.x / 100) * MAP_W, y: (s.y / 100) * MAP_H });

let cache: Block[] | null = null;

/** One city, generated once. Every reality draws these same footprints, which is what makes the shift feel like the *same* place changing. */
export function cityBlocks(): Block[] {
  if (cache) return cache;
  const rnd = rngFor("meridian-footprint");
  const out: Block[] = [];
  const cols = 15, rows = 9, cw = MAP_W / cols, ch = MAP_H / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cx = c * cw + cw / 2, cy = r * ch + ch / 2;
    if (Math.abs(cy - riverY(cx)) < riverHalf(cx) + 40) continue;
    if (SITES.some((s) => { const p = sitePx(s); return Math.hypot(p.x - cx, (p.y - cy) * 1.15) < 92; })) continue;
    if (rnd() < 0.1) continue;
    const w = cw - 18 - rnd() * 14, h = ch - 18 - rnd() * 14;
    const dist = Math.hypot(cx - 600, cy - 360) / 760;
    const hgt = 14 + rnd() * 34 + Math.max(0, 1 - dist) * (30 + rnd() * 50);
    out.push({ x: c * cw + 9 + rnd() * 5, y: r * ch + 9 + rnd() * 5, w, h, hgt, shade: rnd(), seed: Math.floor(rnd() * 1e6), ruin: rnd() < 0.34 });
  }
  cache = out.sort((a, b) => a.y + a.h - (b.y + b.h));
  return cache;
}

export const ELEV = { x: -0.22, y: -0.62 };
