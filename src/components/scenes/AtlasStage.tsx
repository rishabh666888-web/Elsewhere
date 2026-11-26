"use client";
import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { animate } from "motion";
import { Minus, Plus, LocateFixed } from "lucide-react";
import { MAP_H, MAP_W, SITES } from "@/lib/city";
import { REALITY_META, type Reality } from "@/lib/realities";
import { clamp } from "@/lib/rng";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";
import { useActive, useAutoQualityProbe, useQuality } from "@/components/performance-v2/useQuality";
import css from "@/styles/atlas-v2.module.css";
import { CityMap } from "./CityMap";

export type FlyOptions = { /** screen-space offset (px) of where the target should sit relative to the viewport centre */ offsetX?: number; offsetY?: number; instant?: boolean };
export type StageHandle = {
  flyTo: (xPct: number, yPct: number, k?: number, opts?: FlyOptions) => void; zoomBy: (f: number) => void; reset: () => void;
  /** finish a running Reality Shift immediately */ skipShift: () => void;
  /** pan (without changing zoom) only if the point is off-screen — used for keyboard focus */ reveal: (xPct: number, yPct: number) => void;
};
type View = { x: number; y: number; k: number };
type Props = {
  reality: Reality; originRef?: MutableRefObject<{ x: number; y: number } | null>; unlockedSeam?: boolean; interactive?: boolean;
  overlay?: ReactNode; className?: string; ariaLabel?: string;
  /** extra HUD buttons rendered in the control column (e.g. the quality picker) */ controlsExtra?: ReactNode;
  onShiftStart?: (to: Reality) => void; onShiftEnd?: (to: Reality) => void;
};

const MAX_K = 3.6;
const EASE = "cubic-bezier(.7,0,.25,1)";

/** Memoised so committing a shift (parent state change) never re-renders ~1,500 SVG nodes. */
const MapLayer = memo(function MapLayer({ reality, unlockedSeam, ambient }: { reality: Reality; unlockedSeam: boolean; ambient: boolean }) {
  return <CityMap reality={reality} unlockedSeam={unlockedSeam} ambient={ambient} />;
});

type ActiveShift = { to: Reality; anims: Animation[]; done: boolean };

/**
 * Pan/zoom viewport over the shared city, plus the Reality Shift.
 *
 * v2 architecture
 *  • The camera lives in a ref and is written straight to the DOM (transform + --k), coalesced to one write per frame.
 *    Dragging, wheel, pinch, inertia and fly-to never trigger a React render.
 *  • Reality Shift: the incoming skin is revealed through an expanding iris (WAAPI, no per-frame JS) over the *same*
 *    footprint, with a world-specific signature (NOCTURNE power-on sweep, VERDANT sun bloom, ABYSS sonar rings), a soft
 *    settle of the incoming layer and a dim of the outgoing one. No SVG filters. Any pointer/key press skips it.
 *  • Other realities are pre-mounted (hidden) after first paint on HIGH/BALANCED so a shift never pays a mount cost.
 */
export const AtlasStage = forwardRef<StageHandle, Props>(function AtlasStage(
  { reality, originRef, unlockedSeam = false, interactive = true, overlay, className = "", ariaLabel = "Interactive map of Meridian", controlsExtra, onShiftStart, onShiftEnd }, ref,
) {
  const reduced = usePrefersReducedMotion();
  const { tier, profile } = useQuality();
  const kick = useAutoQualityProbe();
  const box = useRef<HTMLDivElement>(null);
  const active = useActive(box);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const geo = useRef({ w: 0, h: 0, mw: MAP_W, mh: MAP_H, s: 1, left: 0, top: 0 });
  const view = useRef<View>({ x: 0, y: 0, k: 1 });
  const touched = useRef(false);
  const tfEls = useRef(new Set<HTMLElement>());
  const hazeRef = useRef<HTMLDivElement>(null);
  const coordRef = useRef<HTMLSpanElement>(null);
  const zoomRef = useRef<HTMLSpanElement>(null);
  const miniRef = useRef<SVGRectElement>(null);
  const raf = useRef(0);
  const flyAnim = useRef<{ stop: () => void } | null>(null);
  const inertia = useRef(0);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ id: number; sx: number; sy: number; moved: boolean; vx: number; vy: number; t: number } | null>(null);
  const pinch = useRef<{ dist: number; k: number } | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);

  const [shown, setShown] = useState<Reality>(reality);
  const [incoming, setIncoming] = useState<Reality | null>(null);
  const [warm, setWarm] = useState<Reality[]>([]);
  const shownRef = useRef(shown); shownRef.current = shown;
  const incomingRef = useRef<Reality | null>(null);
  const shift = useRef<ActiveShift | null>(null);
  const layerEls = useRef(new Map<Reality, HTMLElement>());
  const innerEls = useRef(new Map<Reality, HTMLElement>());
  const fxRef = useRef<HTMLDivElement>(null);
  const onShiftEndRef = useRef(onShiftEnd); onShiftEndRef.current = onShiftEnd;
  const onShiftStartRef = useRef(onShiftStart); onShiftStartRef.current = onShiftStart;
  const cfg = useRef({ reduced, tier, shiftMs: profile.shiftMs, interactive });
  cfg.current = { reduced, tier, shiftMs: profile.shiftMs, interactive };

  /* ───────── camera: write to DOM, never through React ───────── */
  const clampView = useCallback((v: View): View => {
    const g = geo.current, k = clamp(v.k, 1, MAX_K);
    return { k, x: clamp(v.x, Math.min(0, g.w - g.mw * k), 0), y: clamp(v.y, Math.min(0, g.h - g.mh * k), 0) };
  }, []);

  const writeCamera = useCallback(() => {
    raf.current = 0;
    const v = view.current, g = geo.current;
    const t = `translate3d(${v.x.toFixed(2)}px, ${v.y.toFixed(2)}px, 0) scale(${v.k.toFixed(4)})`;
    tfEls.current.forEach((el) => { el.style.transform = t; if (el.dataset.markers) el.style.setProperty("--k", v.k.toFixed(4)); });
    if (hazeRef.current) hazeRef.current.style.transform = `translate3d(${(v.x * 0.07).toFixed(1)}px, ${(v.y * 0.04).toFixed(1)}px, 0)`;
    if (zoomRef.current) zoomRef.current.textContent = `×${v.k.toFixed(2)}`;
    if (miniRef.current && g.mw) {
      const r = miniRef.current;
      r.setAttribute("x", String(((-v.x / (g.mw * v.k)) * 120).toFixed(1))); r.setAttribute("y", String(((-v.y / (g.mh * v.k)) * 76).toFixed(1)));
      r.setAttribute("width", String(((g.w / (g.mw * v.k)) * 120).toFixed(1))); r.setAttribute("height", String(((g.h / (g.mh * v.k)) * 76).toFixed(1)));
    }
  }, []);
  const schedule = useCallback(() => { if (!raf.current) raf.current = requestAnimationFrame(writeCamera); }, [writeCamera]);
  const setView = useCallback((v: View, opts?: { touch?: boolean }) => { view.current = clampView(v); if (opts?.touch !== false) touched.current = true; schedule(); }, [clampView, schedule]);
  const registerTf = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    tfEls.current.add(el);
    const v = view.current;
    el.style.transform = `translate3d(${v.x}px, ${v.y}px, 0) scale(${v.k})`;
    if (el.dataset.markers) el.style.setProperty("--k", String(v.k));
    return () => { tfEls.current.delete(el); };
  }, []);

  useEffect(() => {
    const el = box.current; if (!el) return;
    const measure = () => {
      const w = el.clientWidth, h = el.clientHeight; if (!w) return;
      const s = Math.max(w / MAP_W, h / MAP_H), r = el.getBoundingClientRect();
      geo.current = { w, h, mw: MAP_W * s, mh: MAP_H * s, s, left: r.left, top: r.top };
      if (!touched.current) view.current = { k: 1, x: (w - MAP_W * s) / 2, y: (h - MAP_H * s) / 2 };
      else view.current = clampView(view.current);
      setSize((p) => (p.w === w && p.h === h ? p : { w, h }));
      schedule();
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el); measure();
    return () => { ro.disconnect(); cancelAnimationFrame(raf.current); raf.current = 0; };
  }, [clampView, schedule]);

  const zoomAt = useCallback((cx: number, cy: number, factor: number) => {
    const v = view.current, k = clamp(v.k * factor, 1, MAX_K), r = k / v.k;
    setView({ k, x: cx - (cx - v.x) * r, y: cy - (cy - v.y) * r });
  }, [setView]);

  const stopMotion = useCallback(() => { flyAnim.current?.stop(); flyAnim.current = null; cancelAnimationFrame(inertia.current); inertia.current = 0; }, []);

  const flyTo = useCallback((xPct: number, yPct: number, k = 2, opts: FlyOptions = {}) => {
    stopMotion();
    const g = geo.current, from = { ...view.current }, kk = clamp(k, 1, MAX_K);
    const to = clampView({ k: kk, x: g.w / 2 + (opts.offsetX ?? 0) - (xPct / 100) * g.mw * kk, y: g.h / 2 + (opts.offsetY ?? 0) - (yPct / 100) * g.mh * kk });
    touched.current = true;
    if (cfg.current.reduced || opts.instant) { view.current = to; schedule(); return; }
    const dur = cfg.current.tier === "low" ? 0.45 : cfg.current.tier === "balanced" ? 0.75 : 1.0;
    flyAnim.current = animate(0, 1, {
      duration: dur, ease: [0.65, 0, 0.35, 1],
      onUpdate: (p) => { view.current = { k: from.k + (to.k - from.k) * p, x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p }; writeCamera(); },
      onComplete: () => { flyAnim.current = null; },
    });
  }, [clampView, schedule, stopMotion, writeCamera]);

  /* ───────── reality shift ───────── */
  const commit = useCallback(() => {
    const s = shift.current; if (!s || s.done) return;
    s.done = true; shift.current = null; incomingRef.current = null;
    s.anims.forEach((a) => { try { a.cancel(); } catch { /* already finished */ } });
    shownRef.current = s.to;
    setShown(s.to); setIncoming(null);
    if (originRef) originRef.current = null;
    onShiftEndRef.current?.(s.to);
  }, [originRef]);

  const skipShift = useCallback(() => { const s = shift.current; if (!s || s.done) return; s.anims.forEach((a) => { try { a.finish(); } catch { /* ignore */ } }); commit(); }, [commit]);

  useEffect(() => {
    const target = incomingRef.current ?? shownRef.current;
    if (reality === target) return;
    if (incomingRef.current) skipShift(); // interrupted: land the previous shift instantly, then start the new one
    if (reality === shownRef.current) return;
    incomingRef.current = reality;
    setIncoming(reality);
    onShiftStartRef.current?.(reality);
    kick();
  }, [reality, skipShift, kick]);

  useLayoutEffect(() => {
    if (!incoming) return;
    const box0 = box.current, el = layerEls.current.get(incoming), inner = innerEls.current.get(incoming), from = shownRef.current;
    if (!box0 || !el) { shownRef.current = incoming; setShown(incoming); setIncoming(null); incomingRef.current = null; return; }
    const r = box0.getBoundingClientRect(), o = originRef?.current;
    const ox = o ? clamp(o.x - r.left, 0, r.width) : r.width / 2, oy = o ? clamp(o.y - r.top, 0, r.height) : r.height * 0.86;
    const maxR = Math.hypot(Math.max(ox, r.width - ox), Math.max(oy, r.height - oy)) + 40;
    const { reduced: red, tier: tr, shiftMs } = cfg.current;
    const dur = red ? 220 : shiftMs;
    const anims: Animation[] = [];
    const accent = REALITY_META[incoming].palette.accent;

    if (red) {
      anims.push(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, easing: "ease-out", fill: "both" }));
    } else {
      anims.push(el.animate([{ clipPath: `circle(0px at ${ox}px ${oy}px)` }, { clipPath: `circle(${maxR}px at ${ox}px ${oy}px)` }], { duration: dur, easing: EASE, fill: "both" }));
      if (inner) { inner.style.transformOrigin = `${ox}px ${oy}px`; anims.push(inner.animate([{ transform: "scale(1.05)" }, { transform: "scale(1)" }], { duration: dur * 1.1, easing: "cubic-bezier(.2,.8,.2,1)" })); }
      const under = layerEls.current.get(from);
      if (under && tr !== "low") anims.push(under.animate([{ opacity: 1 }, { opacity: 0.45 }], { duration: dur, easing: "ease-in", fill: "both" }));
      const fx = fxRef.current;
      if (fx && tr !== "low") {
        const rings = Array.from(fx.querySelectorAll<HTMLElement>("[data-ring]"));
        const wash = fx.querySelector<HTMLElement>("[data-wash]"), scan = fx.querySelector<HTMLElement>("[data-scan]");
        rings.forEach((ring, i) => {
          const D = 160; ring.style.width = ring.style.height = `${D}px`; ring.style.left = `${ox - D / 2}px`; ring.style.top = `${oy - D / 2}px`;
          const sc = (maxR * 2) / D;
          anims.push(ring.animate([{ transform: "scale(0)", opacity: 0 }, { opacity: 0.95, offset: 0.12 }, { transform: `scale(${sc})`, opacity: 0 }], { duration: dur * (i === 0 ? 1 : 0.95), delay: i * dur * 0.16, easing: EASE, fill: "both" }));
        });
        if (wash) {
          wash.style.background = `radial-gradient(circle at ${ox}px ${oy}px, ${accent}88 0%, ${accent}22 38%, transparent 70%)`;
          anims.push(wash.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.35 }, { opacity: 0 }], { duration: dur * 1.05, easing: "ease-out", fill: "both" }));
        }
        if (scan) anims.push(scan.animate([{ transform: "translateY(-110%)", opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: "translateY(480%)", opacity: 0 }], { duration: dur * 0.95, easing: "cubic-bezier(.5,0,.3,1)", fill: "both" }));
      }
    }
    const s: ActiveShift = { to: incoming, anims, done: false };
    shift.current = s;
    anims[0].finished.then(() => { if (shift.current === s) commit(); }).catch(() => undefined);
    return () => { if (!s.done && shift.current === s) { s.done = true; shift.current = null; s.anims.forEach((a) => { try { a.cancel(); } catch { /* ignore */ } }); } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming]);

  useEffect(() => () => { const s = shift.current; if (s) { s.done = true; s.anims.forEach((a) => { try { a.cancel(); } catch { /* ignore */ } }); } stopMotion(); cancelAnimationFrame(raf.current); }, [stopMotion]);

  /* pre-mount the other realities (hidden) once the page has settled, so a shift never pays a mount cost */
  useEffect(() => {
    if (!interactive || reduced || tier === "low") return;
    const others = (["nocturne", "verdant", "abyss"] as Reality[]).filter((r) => r !== reality);
    const ids: number[] = [];
    others.forEach((r, i) => ids.push(window.setTimeout(() => {
      const ric = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      const add = () => setWarm((w) => (w.includes(r) ? w : [...w, r]));
      if (ric) ric(add, { timeout: 1500 }); else add();
    }, 1400 + i * 1200)));
    return () => ids.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive, reduced, tier]);

  useImperativeHandle(ref, () => ({
    flyTo, zoomBy: (f) => zoomAt(geo.current.w / 2, geo.current.h / 2, f), reset: () => flyTo(50, 50, 1), skipShift,
    reveal: (xPct, yPct) => {
      const g = geo.current, v = view.current, px = v.x + (xPct / 100) * g.mw * v.k, py = v.y + (yPct / 100) * g.mh * v.k;
      const padX = Math.min(80, g.w * 0.12), padT = 130, padB = 150;
      if (px > padX && px < g.w - padX && py > padT && py < g.h - padB) return;
      flyTo(xPct, yPct, v.k);
    },
  }), [flyTo, zoomAt, skipShift]);

  /* ───────── input ───────── */
  useEffect(() => {
    const el = box.current; if (!el || !interactive) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault(); stopMotion();
      const g = geo.current; zoomAt(e.clientX - g.left, e.clientY - g.top, Math.exp(-e.deltaY * 0.0016));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [interactive, zoomAt, stopMotion]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!interactive) return;
    if (shift.current) skipShift();
    if ((e.target as HTMLElement).closest("[data-ctl],input,a,form")) return;
    stopMotion();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, vx: 0, vy: 0, t: performance.now() };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: view.current.k };
      try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
      if (drag.current) drag.current.moved = true;
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const g = geo.current, v = view.current;
    if (coordRef.current && e.pointerType !== "touch") {
      const xp = clamp(((e.clientX - g.left - v.x) / (g.mw * v.k)) * 100, 0, 100), yp = clamp(((e.clientY - g.top - v.y) / (g.mh * v.k)) * 100, 0, 100);
      coordRef.current.textContent = `${(41.2 + (100 - yp) * 0.0021).toFixed(3)}° N  ${(2 + xp * 0.0023).toFixed(3)}° E`;
    }
    const prev = pointers.current.get(e.pointerId); if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2 - g.left, my = (a.y + b.y) / 2 - g.top;
      const k = clamp(pinch.current.k * (d / pinch.current.dist), 1, MAX_K), q = k / v.k;
      setView({ k, x: mx - (mx - v.x) * q, y: my - (my - v.y) * q });
      return;
    }
    const d = drag.current; if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 7) return; // below threshold a tap still reaches the marker underneath
      d.moved = true; setDragging(true);
      try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    const now = performance.now(), dt = Math.max(1, now - d.t), dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    d.vx = d.vx * 0.6 + (dx / dt) * 0.4; d.vy = d.vy * 0.6 + (dy / dt) * 0.4; d.t = now;
    setView({ ...v, x: v.x + dx, y: v.y + dy });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (d && d.id === e.pointerId) {
      drag.current = null; setDragging(false);
      if (d.moved) {
        suppressClick.current = true; window.setTimeout(() => { suppressClick.current = false; }, 0);
        if (!cfg.current.reduced && Math.hypot(d.vx, d.vy) > 0.25) {
          let vx = d.vx * 16, vy = d.vy * 16;
          const step = () => {
            vx *= 0.93; vy *= 0.93;
            if (Math.hypot(vx, vy) < 0.3) { inertia.current = 0; return; }
            const v = view.current; setView({ ...v, x: v.x + vx, y: v.y + vy });
            inertia.current = requestAnimationFrame(step);
          };
          inertia.current = requestAnimationFrame(step);
        }
      }
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!interactive) return;
    if (shift.current && (e.key === "Escape" || e.key === " " || e.key === "Enter")) { e.preventDefault(); skipShift(); return; }
    if (e.target !== e.currentTarget) return;
    const step = e.shiftKey ? 180 : 70, v = view.current, g = geo.current;
    const map: Record<string, () => void> = {
      ArrowLeft: () => setView({ ...v, x: v.x + step }), ArrowRight: () => setView({ ...v, x: v.x - step }),
      ArrowUp: () => setView({ ...v, y: v.y + step }), ArrowDown: () => setView({ ...v, y: v.y - step }),
      "+": () => zoomAt(g.w / 2, g.h / 2, 1.3), "=": () => zoomAt(g.w / 2, g.h / 2, 1.3), "-": () => zoomAt(g.w / 2, g.h / 2, 1 / 1.3), "0": () => flyTo(50, 50, 1),
    };
    if (map[e.key]) { e.preventDefault(); map[e.key](); }
  };

  /* ───────── render ───────── */
  const layers = Array.from(new Set<Reality>([shown, ...(incoming ? [incoming] : []), ...warm]));
  const g = size.w ? { mw: MAP_W * Math.max(size.w / MAP_W, size.h / MAP_H), mh: MAP_H * Math.max(size.w / MAP_W, size.h / MAP_H) } : { mw: MAP_W, mh: MAP_H };
  const ambient = active && profile.ambient;
  const inPal = incoming ? REALITY_META[incoming].palette : null;
  const showFx = !!incoming && !reduced && tier !== "low";

  return (
    <div
      ref={box} tabIndex={interactive ? 0 : -1} role={interactive ? "group" : "img"} aria-roledescription={interactive ? "map" : undefined} aria-busy={!!incoming}
      aria-label={interactive ? `${ariaLabel}. Drag to pan, scroll or pinch to zoom. Arrow keys pan, plus and minus zoom, zero resets.` : ariaLabel}
      className={`${css.stage} overflow-hidden ${interactive ? "cursor-grab" : ""} ${className}`}
      data-interactive={interactive} data-dragging={dragging} data-ambient={ambient ? "on" : "off"} data-quality={tier}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={onKeyDown}
      onClickCapture={(e) => { if (suppressClick.current) { e.stopPropagation(); e.preventDefault(); } }}
    >
      {layers.map((r) => {
        const isTop = r === (incoming ?? shown), isShown = r === shown;
        return (
          <div key={r} ref={(el) => { if (el) layerEls.current.set(r, el); else layerEls.current.delete(r); }} data-layer={r}
            className="absolute inset-0" style={{ zIndex: isTop ? 2 : isShown ? 1 : 0, display: isTop || isShown ? undefined : "none" }} aria-hidden={!isTop}>
            <div ref={(el) => { if (el) innerEls.current.set(r, el); else innerEls.current.delete(r); }} className="absolute inset-0">
              <div ref={registerTf} data-tf className="absolute left-0 top-0" style={{ width: g.mw, height: g.mh, transformOrigin: "0 0" }}>
                <MapLayer reality={r} unlockedSeam={unlockedSeam} ambient={isTop} />
              </div>
            </div>
          </div>
        );
      })}

      {/* depth haze: moves at a different rate than the map, so the city reads as layers */}
      <div ref={hazeRef} aria-hidden className={css.haze} style={{ zIndex: 3, background: `linear-gradient(180deg, transparent 55%, ${REALITY_META[incoming ?? shown].palette.primary}14 100%)` }} />

      {/* Reality Shift signature (only mounted while shifting) */}
      <div ref={fxRef} aria-hidden className={css.shiftFx} style={{ zIndex: 4 }}>
        {showFx && inPal && (
          <>
            <div data-wash className={css.wash} />
            {Array.from({ length: incoming === "abyss" ? 3 : 1 }, (_, i) => (
              <div key={i} data-ring className={css.ring} style={{ border: `${incoming === "abyss" ? 1.5 : 2.5}px solid ${incoming === "verdant" ? "#ffe08a" : inPal.accent}`, boxShadow: incoming === "abyss" ? undefined : `inset 0 0 28px ${inPal.accent}66` }} />
            ))}
            {incoming === "nocturne" && <div data-scan className={css.scan} style={{ background: `linear-gradient(180deg, transparent, ${inPal.accent}66 55%, ${inPal.primary}99 62%, transparent)` }} />}
          </>
        )}
      </div>

      {/* marker layer rides the same camera; markers counter-scale themselves via --k */}
      <div ref={registerTf} data-tf data-markers className="pointer-events-none absolute left-0 top-0 [&>*]:pointer-events-auto" style={{ width: g.mw, height: g.mh, transformOrigin: "0 0", zIndex: 6 }}>{overlay}</div>

      {interactive && (
        <>
          <div aria-hidden className="mono dim pointer-events-none absolute bottom-3 left-4 hidden items-center gap-3 md:flex" style={{ zIndex: 7 }}>
            <span ref={coordRef}>41.317° N  02.031° E</span><span ref={zoomRef} className="text-ivory/70">×1.00</span>
          </div>
          <svg aria-hidden viewBox="0 0 120 76" className="pointer-events-none absolute bottom-4 left-4 hidden h-[76px] w-[120px] md:block" style={{ zIndex: 7, marginBottom: 28, background: "rgba(8,11,18,.6)", boxShadow: "inset 0 0 0 1px rgba(241,237,227,.2)" }}>
            {SITES.map((s) => <circle key={s.slot} cx={(s.x / 100) * 120} cy={(s.y / 100) * 76} r="2" fill="var(--w-accent, #7fe7eb)" opacity=".85" />)}
            <rect ref={miniRef} x="0" y="0" width="120" height="76" fill="none" stroke="var(--w-accent, #7fe7eb)" strokeWidth="1.2" />
          </svg>
          <div data-ctl className="absolute right-3 top-[calc(var(--nav-h)+8px)] flex flex-col gap-1 md:top-auto md:bottom-4 md:right-4" style={{ zIndex: 8 }}>
            {[{ l: "Zoom in", I: Plus, f: () => zoomAt(geo.current.w / 2, geo.current.h / 2, 1.4) }, { l: "Zoom out", I: Minus, f: () => zoomAt(geo.current.w / 2, geo.current.h / 2, 1 / 1.4) }, { l: "Reset view", I: LocateFixed, f: () => flyTo(50, 50, 1) }].map(({ l, I, f }) => (
              <button key={l} data-ctl aria-label={l} onClick={f} className={css.ctl}><I size={18} /></button>
            ))}
            {controlsExtra}
          </div>
        </>
      )}
    </div>
  );
});
