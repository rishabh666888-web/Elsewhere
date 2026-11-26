import type { Reality } from "@/lib/realities";

/** Landing-page copy and scene settings per reality (palettes come from REALITY_META). */
export const WORLD_COPY: Record<Reality, { theme: string; atmosphere: string; line: string; sound: string; motif: string; place: string }> = {
  nocturne: { theme: "skyline", atmosphere: "NEON", line: "Trains that never arrive. Windows that never darken.", sound: "Rain on rails, a train far away", motif: "Neon rain on steel", place: "Meridian Central, platform nine" },
  verdant: { theme: "ruins", atmosphere: "VERDANT", line: "The towers are still standing. They are simply no longer ours.", sound: "Wind through leaves, a distant bird", motif: "Pollen in the light", place: "The doorway in the orchard" },
  abyss: { theme: "depths", atmosphere: "ABYSS", line: "A city of pressure and signal, under a ceiling of water.", sound: "Deep water, a slow sonar", motif: "Pressure and signal", place: "The engine room beneath the sea" },
};
