"use client";
import { useEffect, useRef } from "react";
import { useFinePointer, usePrefersReducedMotion } from "@/components/fx/useReducedMotion";

const HOVER = "a, button, [role='button'], [data-cursor='hover'], input, select, textarea, summary";

/**
 * A small ring that trails the real pointer. The native cursor is never hidden.
 * v2: no permanent requestAnimationFrame loop. A frame is scheduled only while the ring is still catching up with
 * the pointer and stops once it has settled. Hover detection runs on `pointerover` (target change), not on every
 * `pointermove`. Everything is torn down on unmount, and the ring hides when the pointer leaves the window.
 */
export function Cursor() {
  const fine = useFinePointer();
  const reduced = usePrefersReducedMotion();
  const ring = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!fine) return;
    let x = -100, y = -100, rx = x, ry = y, raf = 0, scale = 1, target = 1, seen = false;
    const paint = () => { if (ring.current) ring.current.style.transform = `translate3d(${rx}px, ${ry}px, 0) scale(${scale})`; };
    const tick = () => {
      rx += (x - rx) * 0.22; ry += (y - ry) * 0.22; scale += (target - scale) * 0.24;
      const settled = Math.abs(x - rx) < 0.2 && Math.abs(y - ry) < 0.2 && Math.abs(target - scale) < 0.01;
      if (settled) { rx = x; ry = y; scale = target; raf = 0; } else raf = requestAnimationFrame(tick);
      paint();
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const show = (v: boolean) => { const o = v ? "1" : "0"; if (ring.current) ring.current.style.opacity = o; if (dot.current) dot.current.style.opacity = o; };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      x = e.clientX; y = e.clientY;
      if (!seen) { seen = true; rx = x; ry = y; show(true); }
      if (dot.current) dot.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (reduced) { rx = x; ry = y; paint(); } else kick();
    };
    const onOver = (e: PointerEvent) => {
      const t = e.target as Element | null;
      target = t?.closest?.(HOVER) ? 1.9 : 1;
      if (reduced) { scale = target; paint(); } else kick();
    };
    const onLeave = () => show(false);
    const onEnter = () => { if (seen) show(true); };
    const onHide = () => { if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; } };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerover", onOver, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.documentElement.addEventListener("pointerenter", onEnter);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      cancelAnimationFrame(raf); raf = 0;
      window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerover", onOver);
      document.documentElement.removeEventListener("pointerleave", onLeave); document.documentElement.removeEventListener("pointerenter", onEnter);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [fine, reduced]);

  if (!fine) return null;
  return (
    <>
      <div ref={ring} aria-hidden className="pointer-events-none fixed left-0 top-0 z-[100] -ml-[14px] -mt-[14px] h-7 w-7 rounded-full border border-cyan/70" style={{ transform: "translate3d(-100px,-100px,0)", opacity: 0, transition: "opacity .2s" }} />
      <div ref={dot} aria-hidden className="pointer-events-none fixed left-0 top-0 z-[100] -ml-[2px] -mt-[2px] h-1 w-1 rounded-full bg-cyan" style={{ transform: "translate3d(-100px,-100px,0)", opacity: 0, transition: "opacity .2s" }} />
    </>
  );
}
