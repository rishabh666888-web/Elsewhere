"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";
import { useQuality } from "@/components/performance-v2/useQuality";

type Opts = { tint?: string; label?: string };
type Ctx = { travel: (href: string, opts?: Opts) => void };
const PortalCtx = createContext<Ctx>({ travel: () => {} });
export const usePortal = () => useContext(PortalCtx);

type Phase = { name: "idle" } | { name: "in" | "out"; tint: string; label: string };

/**
 * The dimensional crossing: rings collapse inward over the route change, then open onto the destination.
 * v2: shorter (≈0.55s in / 0.5s out on HIGH, less on LOW), the route change starts while the iris is still
 * closing so the person never waits for the animation, every timer is tracked and cleared on unmount, and
 * Escape / a second activation can never leave the overlay stuck. Exported API is unchanged.
 */
export function PortalProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const reduced = usePrefersReducedMotion();
  const { profile, tier } = useQuality();
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const pending = useRef<string | null>(null);
  const startedAt = useRef(0);
  const timers = useRef<number[]>([]);
  const cfg = useRef({ reduced, tier, shift: profile.shiftMs });
  useEffect(() => { cfg.current = { reduced, tier, shift: profile.shiftMs }; }, [reduced, tier, profile.shiftMs]);

  const later = useCallback((fn: () => void, ms: number) => { const id = window.setTimeout(fn, ms); timers.current.push(id); return id; }, []);
  const clearAll = useCallback(() => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; }, []);
  useEffect(() => clearAll, [clearAll]);

  const inMs = () => (cfg.current.reduced ? 120 : cfg.current.tier === "low" ? 320 : cfg.current.tier === "balanced" ? 460 : 560);

  const travel = useCallback((href: string, opts: Opts = {}) => {
    if (pending.current) return;
    const tint = opts.tint ?? "#7fe7eb";
    const label = opts.label ?? "Crossing";
    if (href === window.location.pathname + window.location.search) return;
    pending.current = href;
    startedAt.current = Date.now();
    setPhase({ name: "in", tint, label });
    later(() => router.push(href), Math.round(inMs() * 0.72));
    later(() => { if (pending.current) { pending.current = null; setPhase({ name: "idle" }); } }, 6000); // never get stuck
  }, [router, later]);

  useEffect(() => {
    if (!pending.current) return;
    const wait = Math.max(0, inMs() + 60 - (Date.now() - startedAt.current));
    const outMs = reduced ? 150 : tier === "low" ? 320 : 520;
    const t = window.setTimeout(() => {
      pending.current = null;
      setPhase((p) => (p.name === "idle" ? p : { ...p, name: "out" }));
      later(() => setPhase({ name: "idle" }), outMs);
    }, wait);
    return () => window.clearTimeout(t);
  }, [pathname, reduced, tier, later]);

  const value = useMemo(() => ({ travel }), [travel]);
  const active = phase.name !== "idle" ? phase : null;
  const d = reduced ? 0.12 : tier === "low" ? 0.3 : tier === "balanced" ? 0.44 : 0.54;
  const rings = reduced || tier === "low" ? 0 : tier === "balanced" ? 3 : 5;

  return (
    <PortalCtx.Provider value={value}>
      {children}
      <AnimatePresence>
        {active && (
          <motion.div
            key="portal" aria-hidden role="presentation"
            className="fixed inset-0 z-[90] flex items-center justify-center pointer-events-auto"
            style={{ background: `radial-gradient(circle at 50% 50%, #080b12 0%, #080b12 35%, ${active.tint}33 100%)` }}
            initial={reduced ? { opacity: 0 } : { clipPath: "circle(0% at 50% 50%)" }}
            animate={active.name === "in" ? (reduced ? { opacity: 1 } : { clipPath: "circle(82% at 50% 50%)" }) : (reduced ? { opacity: 0 } : { clipPath: "circle(0% at 50% 50%)" })}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: d, ease: [0.76, 0, 0.24, 1] }}
          >
            {Array.from({ length: rings }, (_, i) => (
              <span key={i} className="absolute rounded-full" style={{
                width: `${22 + i * 16}vmin`, height: `${22 + i * 16}vmin`, border: `1px solid ${active.tint}`, opacity: 0.55 - i * 0.09,
                animation: `${i % 2 ? "spin" : "spin-r"} ${14 + i * 5}s linear infinite`, borderStyle: i % 2 ? "dashed" : "solid",
              }} />
            ))}
            <div className="relative text-center">
              <div className="mono dim">{active.label}</div>
              <div className="display text-5xl mt-2" style={{ color: active.tint }}>41.317° N</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PortalCtx.Provider>
  );
}
