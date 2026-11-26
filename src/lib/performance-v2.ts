/**
 * performance-v2 — a small, transparent visual-quality system (Person C).
 *
 * Settings:  "auto" | "high" | "balanced" | "low"        (what the person chooses; persisted)
 * Tiers:     "high" | "balanced" | "low"                 (what components actually render with)
 *
 * Everything here is framework-free and SSR-safe. React bindings live in `components/performance-v2`.
 * Quality NEVER removes content or core interactions — it only scales decorative cost
 * (particle counts, blur, ambient loops, transition length, parallax).
 */

export type QualitySetting = "auto" | "high" | "balanced" | "low";
export type QualityTier = "high" | "balanced" | "low";

export const QUALITY_SETTINGS: readonly QualitySetting[] = ["auto", "high", "balanced", "low"];
export const QUALITY_STORAGE_KEY = "elsewhere:quality-v2";
/** sessionStorage key where AUTO remembers a runtime downgrade (never persisted across sessions). */
export const QUALITY_AUTO_KEY = "elsewhere:quality-v2:auto-cap";
/** Window event fired on every change: `CustomEvent<{ setting, tier }>`. Other tabs are synced through `storage`. */
export const QUALITY_EVENT = "elsewhere:quality-change";

export type QualityProfile = {
  tier: QualityTier;
  /** multiplier applied to any particle count */
  particleScale: number;
  /** run infinite ambient loops (flicker, sway, fog drift, sonar…) */
  ambient: boolean;
  /** allow backdrop-filter / CSS blur on panels and large layers */
  blur: boolean;
  /** pointer-driven parallax on layered scenes */
  parallax: boolean;
  /** upper bound for decorative transitions such as the Reality Shift, in ms */
  shiftMs: number;
  /** WebGL devicePixelRatio cap (for any renderer a consumer creates) */
  maxDpr: number;
  /** allow SVG filter effects (feTurbulence, displacement, feGaussianBlur) on big surfaces */
  svgFilters: boolean;
};

export const QUALITY_PROFILES: Record<QualityTier, QualityProfile> = {
  high: { tier: "high", particleScale: 1, ambient: true, blur: true, parallax: true, shiftMs: 1500, maxDpr: 2, svgFilters: true },
  balanced: { tier: "balanced", particleScale: 0.55, ambient: true, blur: false, parallax: true, shiftMs: 1100, maxDpr: 1.5, svgFilters: false },
  low: { tier: "low", particleScale: 0.2, ambient: false, blur: false, parallax: false, shiftMs: 800, maxDpr: 1, svgFilters: false },
};

export const isQualitySetting = (v: unknown): v is QualitySetting => typeof v === "string" && (QUALITY_SETTINGS as readonly string[]).includes(v);
export const isQualityTier = (v: unknown): v is QualityTier => v === "high" || v === "balanced" || v === "low";

export type QualityEnv = {
  reducedMotion?: boolean;
  saveData?: boolean;
  deviceMemory?: number;
  hardwareConcurrency?: number;
  coarsePointer?: boolean;
  viewportWidth?: number;
};

/**
 * Conservative static guess for AUTO. Deliberately biased towards "balanced": it only returns "high"
 * when several independent signals agree the device is strong, and only returns "low" on clear evidence.
 */
export function heuristicTier(env: QualityEnv): QualityTier {
  if (env.reducedMotion || env.saveData) return "low";
  const mem = env.deviceMemory, cores = env.hardwareConcurrency;
  if ((mem !== undefined && mem <= 2) || (cores !== undefined && cores <= 2)) return "low";
  const small = (env.viewportWidth ?? 1024) < 700;
  const strong = (mem === undefined || mem >= 8) && (cores === undefined || cores >= 8);
  if (strong && !env.coarsePointer && !small) return "high";
  return "balanced";
}

const ORDER: QualityTier[] = ["low", "balanced", "high"];
export const lowerTier = (t: QualityTier): QualityTier => ORDER[Math.max(0, ORDER.indexOf(t) - 1)];
export const minTier = (a: QualityTier, b: QualityTier): QualityTier => (ORDER.indexOf(a) <= ORDER.indexOf(b) ? a : b);

/** Resolve the tier components render with. `autoCap` is a runtime downgrade recorded by the frame probe. */
export function resolveTier(setting: QualitySetting, env: QualityEnv, autoCap?: QualityTier | null): QualityTier {
  if (env.reducedMotion && setting !== "high") return "low"; // OS preference wins unless the person explicitly forces HIGH
  if (setting !== "auto") return setting;
  const base = heuristicTier(env);
  return autoCap ? minTier(base, autoCap) : base;
}

/* ───────────── AUTO runtime measurement (hysteresis; downgrade-only) ───────────── */

export type FrameWindow = { frames: number[]; /** ms the window covered */ spanMs: number };

/** p-th percentile of a numeric array (nearest rank). */
export function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}

export type ProbeState = { bad: number; good: number };
export const PROBE_INITIAL: ProbeState = { bad: 0, good: 0 };
/** frames needed for a window to count, and consecutive bad windows needed to downgrade. */
export const PROBE_MIN_FRAMES = 40;
export const PROBE_BAD_WINDOWS = 3;
export const PROBE_BAD_P90_MS = 42; // ≈ <24fps at the 90th percentile

/**
 * Feed one measured window. Returns the next state and whether the caller should drop one tier.
 * Rules (no oscillation): windows with too few frames are ignored; only `PROBE_BAD_WINDOWS` *consecutive*
 * bad windows trigger a downgrade; a good window resets the bad counter; AUTO never upgrades at runtime.
 */
export function evaluateWindow(state: ProbeState, w: FrameWindow): { state: ProbeState; downgrade: boolean } {
  if (w.frames.length < PROBE_MIN_FRAMES) return { state, downgrade: false };
  const bad = percentile(w.frames, 90) > PROBE_BAD_P90_MS;
  if (!bad) return { state: { bad: 0, good: state.good + 1 }, downgrade: false };
  const n = state.bad + 1;
  if (n >= PROBE_BAD_WINDOWS) return { state: PROBE_INITIAL, downgrade: true };
  return { state: { bad: n, good: 0 }, downgrade: false };
}

/* ───────────── store (browser only; every access is guarded) ───────────── */

type Listener = () => void;
const listeners = new Set<Listener>();
let cached: { setting: QualitySetting; tier: QualityTier } | null = null;

export const DEFAULT_SERVER_TIER: QualityTier = "high"; // SSR + first client render must match; real value arrives right after hydration

function readStorage(kind: "local" | "session", key: string): string | null {
  try { return (kind === "local" ? window.localStorage : window.sessionStorage).getItem(key); } catch { return null; }
}
function writeStorage(kind: "local" | "session", key: string, value: string | null) {
  try {
    const s = kind === "local" ? window.localStorage : window.sessionStorage;
    if (value === null) s.removeItem(key); else s.setItem(key, value);
  } catch { /* private mode / blocked storage: setting still applies for this page view */ }
}

export function detectEnv(): QualityEnv {
  if (typeof window === "undefined") return {};
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return {
    reducedMotion: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
    saveData: nav.connection?.saveData === true,
    deviceMemory: nav.deviceMemory,
    hardwareConcurrency: nav.hardwareConcurrency,
    coarsePointer: window.matchMedia?.("(pointer: coarse)").matches,
    viewportWidth: window.innerWidth,
  };
}

function compute(): { setting: QualitySetting; tier: QualityTier } {
  const raw = readStorage("local", QUALITY_STORAGE_KEY);
  const setting: QualitySetting = isQualitySetting(raw) ? raw : "auto";
  const cap = readStorage("session", QUALITY_AUTO_KEY);
  return { setting, tier: resolveTier(setting, detectEnv(), isQualityTier(cap) ? cap : null) };
}

function emit() {
  cached = compute();
  listeners.forEach((l) => l());
  try { window.dispatchEvent(new CustomEvent(QUALITY_EVENT, { detail: cached })); } catch { /* old browsers */ }
}

let wired = false;
function wire() {
  if (wired || typeof window === "undefined") return;
  wired = true;
  window.addEventListener("storage", (e) => { if (e.key === QUALITY_STORAGE_KEY || e.key === QUALITY_AUTO_KEY) emit(); });
  window.matchMedia?.("(prefers-reduced-motion: reduce)").addEventListener?.("change", emit);
}

/** Snapshot for `useSyncExternalStore`. Stable object identity between changes. */
export function getQualitySnapshot(): { setting: QualitySetting; tier: QualityTier } {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  wire();
  return (cached ??= compute());
}
const SERVER_SNAPSHOT = { setting: "auto" as QualitySetting, tier: DEFAULT_SERVER_TIER };
export const getServerQualitySnapshot = () => SERVER_SNAPSHOT;

export function subscribeQuality(l: Listener): () => void {
  wire();
  listeners.add(l);
  return () => { listeners.delete(l); };
}

/** Persist the person's choice. Choosing anything other than AUTO also clears AUTO's runtime cap. */
export function setQualitySetting(setting: QualitySetting): void {
  if (typeof window === "undefined" || !isQualitySetting(setting)) return;
  writeStorage("local", QUALITY_STORAGE_KEY, setting);
  if (setting !== "auto") writeStorage("session", QUALITY_AUTO_KEY, null);
  emit();
}

/** AUTO's probe calls this when sustained slow frames were measured. No-op unless the setting is AUTO. */
export function reportAutoDowngrade(): QualityTier | null {
  if (typeof window === "undefined") return null;
  const cur = getQualitySnapshot();
  if (cur.setting !== "auto" || cur.tier === "low") return null;
  const next = lowerTier(cur.tier);
  writeStorage("session", QUALITY_AUTO_KEY, next);
  emit();
  return next;
}

export const getQualityProfile = (tier: QualityTier): QualityProfile => QUALITY_PROFILES[tier];

/** Scale a particle count; always keeps at least `min` so LOW is sparse, not empty. */
export const scaleCount = (base: number, tier: QualityTier, min = 4): number =>
  base <= 0 ? 0 : Math.max(Math.min(min, base), Math.round(base * QUALITY_PROFILES[tier].particleScale));

/** Test hook: clears module state. */
export function __resetQualityForTests() { cached = null; listeners.clear(); }
