import type { WorldPalette } from "@/db/schema";

export type Reality = "nocturne" | "verdant" | "abyss";
export const REALITIES: Reality[] = ["nocturne", "verdant", "abyss"];

export const REALITY_META: Record<Reality, { n: string; name: string; epithet: string; palette: WorldPalette; sound: string }> = {
  nocturne: { n: "01", name: "NOCTURNE", epithet: "The city that never sleeps", palette: { bg: "#070613", surface: "#120d2b", primary: "#4a7bff", accent: "#ff3d9a", ink: "#e9e6ff" }, sound: "Neon hum, distant transit" },
  verdant: { n: "02", name: "VERDANT", epithet: "The city nature reclaimed", palette: { bg: "#0b180f", surface: "#13301b", primary: "#7fcf6a", accent: "#f2c14e", ink: "#f4f0dc" }, sound: "Wind through leaves" },
  abyss: { n: "03", name: "ABYSS", epithet: "The city beneath the ocean", palette: { bg: "#031420", surface: "#06293a", primary: "#14c8d6", accent: "#7ffbe8", ink: "#d9f7fb" }, sound: "Deep water, sonar" },
};

export const isReality = (s: string): s is Reality => (REALITIES as string[]).includes(s);

export const worldVars = (p: WorldPalette): React.CSSProperties =>
  ({ "--w-bg": p.bg, "--w-surface": p.surface, "--w-primary": p.primary, "--w-accent": p.accent, "--w-ink": p.ink }) as React.CSSProperties;

export const ATMOSPHERE_FX: Record<string, { kind: "rise" | "fall" | "drift" | "twinkle"; count: number; size: [number, number]; label: string }> = {
  NEON: { kind: "fall", count: 26, size: [1, 2], label: "Neon rain" },
  VERDANT: { kind: "drift", count: 22, size: [2, 4], label: "Pollen and light" },
  ABYSS: { kind: "rise", count: 24, size: [2, 5], label: "Deep water" },
  ARID: { kind: "drift", count: 20, size: [1, 3], label: "Wind-blown dust" },
  CELESTIAL: { kind: "twinkle", count: 46, size: [1, 3], label: "Starlight" },
  FROZEN: { kind: "fall", count: 30, size: [2, 4], label: "Falling frost" },
  EMBER: { kind: "rise", count: 26, size: [1, 3], label: "Rising embers" },
  SPECTRAL: { kind: "drift", count: 20, size: [2, 6], label: "Drifting wisps" },
};

export const ATMOSPHERE_LIST = Object.keys(ATMOSPHERE_FX);

/** Starting palettes offered by the creator for each atmosphere. */
export const ATMOSPHERE_PRESETS: Record<string, WorldPalette> = {
  NEON: { bg: "#070613", surface: "#120d2b", primary: "#4a7bff", accent: "#ff3d9a", ink: "#e9e6ff" },
  VERDANT: { bg: "#0b180f", surface: "#13301b", primary: "#7fcf6a", accent: "#f2c14e", ink: "#f4f0dc" },
  ABYSS: { bg: "#031420", surface: "#06293a", primary: "#14c8d6", accent: "#7ffbe8", ink: "#d9f7fb" },
  ARID: { bg: "#1a0f08", surface: "#33200f", primary: "#f0a24b", accent: "#ffe3b0", ink: "#fbeed8" },
  CELESTIAL: { bg: "#080a1c", surface: "#12163a", primary: "#a9b8ff", accent: "#ffd27a", ink: "#eef0ff" },
  FROZEN: { bg: "#08131c", surface: "#10283a", primary: "#a6e1ff", accent: "#ffffff", ink: "#eaf7ff" },
  EMBER: { bg: "#160806", surface: "#2d120c", primary: "#ff7a3d", accent: "#ffcf6b", ink: "#ffeedd" },
  SPECTRAL: { bg: "#0a0a14", surface: "#161628", primary: "#9b8ad6", accent: "#7fe7eb", ink: "#f1ede3" },
};
