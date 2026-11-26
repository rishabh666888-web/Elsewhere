"use client";
import { useRef } from "react";
import { rngFor } from "@/lib/rng";
import { scaleCount } from "@/lib/performance-v2";
import { useActive, useQuality } from "@/components/performance-v2/useQuality";

type Kind = "rise" | "fall" | "drift" | "twinkle";

/**
 * Cheap ambient particles: DOM nodes animated with CSS only. Deterministic for a given seed.
 * v2: the count follows the visual-quality tier (AUTO/HIGH/BALANCED/LOW), and the field pauses (and releases its
 * compositor layers) while offscreen, in a hidden tab, or on LOW. Props are unchanged; `quality` is an optional
 * explicit override for callers that want to opt out of the global setting.
 */
export function ParticleField({
  seed, count = 20, kind = "drift", color = "#fff", size = [1, 3], opacity = 0.7, className = "", quality,
}: { seed: string; count?: number; kind?: Kind; color?: string; size?: [number, number]; opacity?: number; className?: string; quality?: "high" | "balanced" | "low" }) {
  const ref = useRef<HTMLDivElement>(null);
  const q = useQuality();
  const active = useActive(ref);
  const tier = quality ?? q.tier;
  const n = scaleCount(count, tier);
  const paused = !active || tier === "low" || !q.profile.ambient && !quality;
  const rnd = rngFor(seed + kind);
  const items = Array.from({ length: n }, (_, i) => {
    const s = size[0] + rnd() * (size[1] - size[0]);
    return {
      i, left: rnd() * 100, top: kind === "fall" ? -5 : kind === "rise" ? 100 : rnd() * 100,
      s, dur: 8 + rnd() * 14, delay: -rnd() * 20, dx: (rnd() - 0.5) * 120, dy: (rnd() - 0.5) * 80, po: opacity * (0.4 + rnd() * 0.6),
    };
  });
  return (
    <div ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} data-particles={tier}>
      {items.map((p) => (
        <span
          key={p.i}
          className={`particle p-${kind}`}
          style={{
            left: `${p.left}%`, top: kind === "twinkle" || kind === "drift" ? `${p.top}%` : "0",
            width: p.s, height: p.s, background: color, boxShadow: p.s > 2 && tier === "high" ? `0 0 ${p.s * 3}px ${color}` : undefined,
            ["--dur" as string]: `${kind === "twinkle" ? 3 + p.dur / 4 : p.dur}s`, ["--delay" as string]: `${p.delay}s`,
            ["--dx" as string]: `${p.dx}px`, ["--dy" as string]: `${p.dy}px`, ["--po" as string]: p.po,
            ...(kind === "rise" ? { top: "auto", bottom: 0 } : {}),
            ...(paused ? { animationPlayState: "paused", willChange: "auto" } : {}),
          }}
        />
      ))}
    </div>
  );
}
