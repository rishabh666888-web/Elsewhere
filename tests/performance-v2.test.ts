import { describe, expect, it } from "vitest";
import {
  PROBE_BAD_P90_MS, PROBE_BAD_WINDOWS, PROBE_INITIAL, PROBE_MIN_FRAMES, QUALITY_PROFILES, evaluateWindow, heuristicTier, isQualitySetting,
  lowerTier, percentile, resolveTier, scaleCount, type ProbeState,
} from "@/lib/performance-v2";

describe("performance-v2: tier resolution", () => {
  it("is conservative: only strong, fine-pointer, wide devices get HIGH", () => {
    expect(heuristicTier({ deviceMemory: 8, hardwareConcurrency: 12, viewportWidth: 1600 })).toBe("high");
    expect(heuristicTier({ deviceMemory: 8, hardwareConcurrency: 12, viewportWidth: 390, coarsePointer: true })).toBe("balanced");
    expect(heuristicTier({ viewportWidth: 1600 })).toBe("high"); // unknown capabilities (Safari/Firefox) on a desktop viewport
    expect(heuristicTier({ deviceMemory: 4, hardwareConcurrency: 8, viewportWidth: 1600 })).toBe("balanced");
  });
  it("goes LOW only on clear evidence", () => {
    expect(heuristicTier({ saveData: true })).toBe("low");
    expect(heuristicTier({ deviceMemory: 2 })).toBe("low");
    expect(heuristicTier({ hardwareConcurrency: 2 })).toBe("low");
    expect(heuristicTier({ reducedMotion: true })).toBe("low");
  });
  it("explicit settings win, except OS reduced-motion which beats everything but an explicit HIGH", () => {
    expect(resolveTier("balanced", { deviceMemory: 1 })).toBe("balanced");
    expect(resolveTier("low", { deviceMemory: 16, hardwareConcurrency: 16 })).toBe("low");
    expect(resolveTier("balanced", { reducedMotion: true })).toBe("low");
    expect(resolveTier("auto", { reducedMotion: true })).toBe("low");
    expect(resolveTier("high", { reducedMotion: true })).toBe("high");
  });
  it("AUTO applies a runtime cap but never raises above the heuristic", () => {
    const strong = { deviceMemory: 8, hardwareConcurrency: 12, viewportWidth: 1600 };
    expect(resolveTier("auto", strong, "balanced")).toBe("balanced");
    expect(resolveTier("auto", strong, "low")).toBe("low");
    expect(resolveTier("auto", { deviceMemory: 4, hardwareConcurrency: 8, viewportWidth: 1600 }, "high")).toBe("balanced");
    expect(resolveTier("high", strong, "low")).toBe("high"); // caps only apply to AUTO
  });
  it("validates settings and steps tiers down", () => {
    expect(["auto", "high", "balanced", "low"].every(isQualitySetting)).toBe(true);
    expect(isQualitySetting("ultra")).toBe(false);
    expect(lowerTier("high")).toBe("balanced"); expect(lowerTier("balanced")).toBe("low"); expect(lowerTier("low")).toBe("low");
  });
});

describe("performance-v2: profiles never remove core function", () => {
  it("costs decrease monotonically and LOW is sparse rather than empty", () => {
    const { high, balanced, low } = QUALITY_PROFILES;
    expect(high.particleScale).toBeGreaterThan(balanced.particleScale);
    expect(balanced.particleScale).toBeGreaterThan(low.particleScale);
    expect(low.particleScale).toBeGreaterThan(0);
    expect(high.shiftMs).toBeGreaterThan(low.shiftMs);
    expect(high.shiftMs).toBeLessThanOrEqual(1800); expect(low.shiftMs).toBeGreaterThanOrEqual(800); // the brief: 0.8–1.8 s
    expect(low.ambient).toBe(false); expect(low.blur).toBe(false);
  });
  it("scaleCount keeps a floor", () => {
    expect(scaleCount(34, "high")).toBe(34);
    expect(scaleCount(34, "low")).toBeGreaterThanOrEqual(4);
    expect(scaleCount(2, "low")).toBe(2);
    expect(scaleCount(0, "high")).toBe(0);
  });
});

describe("performance-v2: AUTO probe hysteresis", () => {
  const win = (ms: number, n = PROBE_MIN_FRAMES + 10) => ({ frames: Array.from({ length: n }, () => ms), spanMs: ms * n });
  it("percentile is nearest-rank", () => { expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 90)).toBe(10); expect(percentile([], 50)).toBe(0); });
  it("ignores windows with too few frames", () => {
    expect(evaluateWindow(PROBE_INITIAL, { frames: [200, 200], spanMs: 400 })).toEqual({ state: PROBE_INITIAL, downgrade: false });
  });
  it("downgrades only after consecutive slow windows", () => {
    let s: ProbeState = PROBE_INITIAL; let out = false;
    for (let i = 0; i < PROBE_BAD_WINDOWS; i++) { const r = evaluateWindow(s, win(PROBE_BAD_P90_MS + 20)); s = r.state; out = r.downgrade; if (i < PROBE_BAD_WINDOWS - 1) expect(out).toBe(false); }
    expect(out).toBe(true);
  });
  it("a single good window resets the counter (no oscillation from a one-off hitch)", () => {
    let s: ProbeState = PROBE_INITIAL;
    s = evaluateWindow(s, win(80)).state; s = evaluateWindow(s, win(80)).state;
    s = evaluateWindow(s, win(16)).state;
    expect(s.bad).toBe(0);
    expect(evaluateWindow(s, win(80)).downgrade).toBe(false);
  });
  it("smooth frames never downgrade", () => {
    let s: ProbeState = PROBE_INITIAL; for (let i = 0; i < 10; i++) { const r = evaluateWindow(s, win(16.7)); expect(r.downgrade).toBe(false); s = r.state; }
  });
});
