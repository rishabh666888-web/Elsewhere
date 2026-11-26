"use client";
import { useEffect, type RefObject } from "react";
import { useQuality } from "@/components/performance-v2/useQuality";
import { usePrefersReducedMotion } from "./useReducedMotion";

/**
 * Writes --px / --py (−1…1) onto an element from pointer position. Layers consume them in CSS.
 *
 * v2: no permanent rAF loop. A frame is scheduled only while the eased value is still travelling toward the
 * pointer, and stops once settled. The element rect is cached (not re-measured on every move), listeners are
 * only attached while the element is on screen, and the effect is off on LOW quality / reduced motion.
 * Public signature is unchanged: `useParallax(ref)`.
 */
export function useParallax(ref: RefObject<HTMLElement | null>) {
  const reduced = usePrefersReducedMotion();
  const { profile } = useQuality();
  const enabled = !reduced && profile.parallax;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!enabled) { el.style.setProperty("--px", "0"); el.style.setProperty("--py", "0"); return; }
    let raf = 0, tx = 0, ty = 0, cx = 0, cy = 0, rect: DOMRect | null = null, attached = false;
    const set = () => { el.style.setProperty("--px", cx.toFixed(3)); el.style.setProperty("--py", cy.toFixed(3)); };
    const tick = () => {
      cx += (tx - cx) * 0.12; cy += (ty - cy) * 0.12;
      if (Math.abs(tx - cx) < 0.002 && Math.abs(ty - cy) < 0.002) { cx = tx; cy = ty; set(); raf = 0; return; }
      set(); raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      rect ??= el.getBoundingClientRect();
      tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2; ty = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      kick();
    };
    const onLeave = () => { tx = 0; ty = 0; kick(); };
    const invalidate = () => { rect = null; };
    const attach = () => {
      if (attached) return; attached = true;
      el.addEventListener("pointermove", onMove, { passive: true });
      el.addEventListener("pointerleave", onLeave, { passive: true });
      window.addEventListener("scroll", invalidate, { passive: true });
      window.addEventListener("resize", invalidate, { passive: true });
    };
    const detach = () => {
      if (!attached) return; attached = false; rect = null;
      el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", invalidate); window.removeEventListener("resize", invalidate);
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    };
    let io: IntersectionObserver | undefined;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver((es) => (es[es.length - 1].isIntersecting ? attach() : detach()), { rootMargin: "60px" });
      io.observe(el);
    } else attach();
    return () => { io?.disconnect(); detach(); };
  }, [ref, enabled]);
}
