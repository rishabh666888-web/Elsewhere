"use client";
import { useEffect, useRef, useState, type RefObject, type ReactNode, type CSSProperties } from "react";

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** Tiny rAF tween (no library, cancellable). Returns a cancel function. */
export function tween(from: number, to: number, ms: number, onUpdate: (v: number) => void, ease: (t: number) => number = easeInOut, onDone?: () => void) {
  let raf = 0, cancelled = false;
  const t0 = performance.now();
  const tick = (t: number) => {
    if (cancelled) return;
    const k = clamp01((t - t0) / ms);
    onUpdate(from + (to - from) * ease(k));
    if (k < 1) raf = requestAnimationFrame(tick); else onDone?.();
  };
  raf = requestAnimationFrame(tick);
  return () => { cancelled = true; cancelAnimationFrame(raf); };
}

/**
 * Marks an element `data-inview="true|false"` from an IntersectionObserver, with no React state.
 * CSS uses it to pause animations that are off screen; rAF loops read it from the ref.
 */
export function useInView(ref: RefObject<HTMLElement | null>, rootMargin = "120px"): RefObject<boolean> {
  const inView = useRef(true);
  useEffect(() => {
    const el = ref.current; if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => { inView.current = e.isIntersecting; el.dataset.inview = String(e.isIntersecting); }, { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);
  return inView;
}

/**
 * Pointer → CSS variables, eased in a rAF loop that only runs while the pointer is moving.
 * --px / --py in −1…1 (parallax), --mx / --my in % (lighting hotspot). No React state, no per-frame renders.
 */
export function usePointerVars(ref: RefObject<HTMLElement | null>, enabled = true, ease = 0.085) {
  useEffect(() => {
    const el = ref.current; if (!el || !enabled) return;
    let raf = 0, running = false;
    let tx = 0, ty = 0, tmx = 50, tmy = 38, cx = 0, cy = 0, cmx = 50, cmy = 38;
    const loop = () => {
      cx += (tx - cx) * ease; cy += (ty - cy) * ease; cmx += (tmx - cmx) * ease; cmy += (tmy - cmy) * ease;
      el.style.setProperty("--px", cx.toFixed(3)); el.style.setProperty("--py", cy.toFixed(3));
      el.style.setProperty("--mx", `${cmx.toFixed(1)}%`); el.style.setProperty("--my", `${cmy.toFixed(1)}%`);
      if (Math.abs(tx - cx) + Math.abs(ty - cy) + (Math.abs(tmx - cmx) + Math.abs(tmy - cmy)) / 100 > 0.002) raf = requestAnimationFrame(loop);
      else running = false;
    };
    const kick = () => { if (!running) { running = true; raf = requestAnimationFrame(loop); } };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      const nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
      tx = clamp01(nx) * 2 - 1; ty = clamp01(ny) * 2 - 1; tmx = clamp01(nx) * 100; tmy = clamp01(ny) * 100; kick();
    };
    const leave = () => { tx = 0; ty = 0; tmx = 50; tmy = 38; kick(); };
    el.addEventListener("pointermove", move, { passive: true });
    el.addEventListener("pointerleave", leave);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); cancelAnimationFrame(raf); };
  }, [ref, enabled, ease]);
}

/**
 * Scroll progress → `--p` (0…1) on the element, plus an optional callback. One passive listener, attached only
 * while the element is near the viewport. "through": 0 as it enters the bottom, 1 as it leaves the top.
 * "leave": 0 while the element fills the viewport top, 1 once it has scrolled fully out (for a hero).
 * "sticky": 0 when its top reaches the viewport top, 1 when its bottom reaches the viewport bottom (for a tall section with a sticky child).
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, mode: "through" | "sticky" | "leave", enabled = true, onUpdate?: (p: number) => void) {
  const cb = useRef(onUpdate); useEffect(() => { cb.current = onUpdate; });
  useEffect(() => {
    const el = ref.current; if (!el || !enabled) return;
    let raf = 0, attached = false, last = -1;
    const compute = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), vh = window.innerHeight;
      const p = mode === "sticky" ? clamp01(-r.top / Math.max(1, r.height - vh)) : mode === "leave" ? clamp01(-r.top / Math.max(1, r.height)) : clamp01((vh - r.top) / (vh + r.height));
      if (Math.abs(p - last) < 0.0005) return;
      last = p; el.style.setProperty("--p", p.toFixed(4)); cb.current?.(p);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(compute); };
    const attach = () => { if (attached) return; attached = true; window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on); on(); };
    const detach = () => { if (!attached) return; attached = false; window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
    compute();
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([e]) => (e.isIntersecting ? attach() : detach()), { rootMargin: "200px" });
    if (io) io.observe(el); else attach();
    return () => { io?.disconnect(); detach(); cancelAnimationFrame(raf); };
  }, [ref, mode, enabled]);
}

/** Renders children only once the placeholder nears the viewport, so heavy SVG scenes never block first paint. */
export function LazyMount({ children, className, style, rootMargin = "700px" }: { children: ReactNode; className?: string; style?: CSSProperties; rootMargin?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setShow(true); return; } // eslint-disable-line react-hooks/set-state-in-effect
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShow(true); io.disconnect(); } }, { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);
  return <div ref={ref} className={className} style={style}>{show ? children : null}</div>;
}

/** Pure helpers kept here so they can be unit-tested without a DOM. */
export const SPLIT_MIN = 6, SPLIT_MAX = 94, SPLIT_GAP = 12;
/** Move one of the two dividers while keeping both inside the stage and at least SPLIT_GAP apart. */
export function moveSplit(split: [number, number], which: 0 | 1, to: number): [number, number] {
  if (which === 0) return [Math.min(Math.max(to, SPLIT_MIN), split[1] - SPLIT_GAP), split[1]];
  return [split[0], Math.max(Math.min(to, SPLIT_MAX), split[0] + SPLIT_GAP)];
}
export const nearestDivider = (split: [number, number], at: number): 0 | 1 => (Math.abs(at - split[0]) <= Math.abs(at - split[1]) ? 0 : 1);
/** Minute shown on the 03:xx readout for scroll progress p (0…1): 03:14 → 03:17, reaching 03:17 at p ≥ 0.82. */
export const signalMinute = (p: number) => 14 + Math.min(3, Math.floor(clamp01(p / 0.82) * 3.999));
