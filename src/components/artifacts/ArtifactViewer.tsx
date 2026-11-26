"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Lock, Pause, Play, RotateCcw, ZoomIn, ZoomOut, ChevronLeft, ChevronRight, ChevronUp, ChevronDown } from "lucide-react";
import type { ArtifactDetail } from "@/server/queries";
import { REALITY_META, worldVars, type Reality } from "@/lib/realities";
import { api } from "@/lib/client-api";
import { useApp } from "@/lib/store";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";
import { useActive } from "@/components/performance-v2/useQuality";
import css from "@/styles/atlas-v2.module.css";
import { ArtifactGlyph } from "./ArtifactGlyph";

type Pose = { rx: number; ry: number; z: number };
const LIM = { rx: 26, ry: 42, zMin: 1, zMax: 2.6 };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * Museum-style inspection stage for one object. The artwork is a layered 2D illustration, so instead of faking a
 * full 3D turn it supports an honest *tilt-and-zoom* inspection (±26° / ±42°, up to 2.6×) with a moving specular sheen.
 * The pose lives in a ref and is written straight to CSS variables: no per-frame React renders. The gentle idle sway
 * only runs while the stage is on screen, nothing is being dragged, and motion is allowed — and it has a pause button.
 * Mouse/touch: drag to tilt, pinch to zoom. Keyboard: arrows tilt, + / − zoom, 0 resets, Space pauses the sway.
 */
export function ArtifactViewer({ initial, signedIn }: { initial: ArtifactDetail; signedIn: boolean }) {
  const { guestFound } = useApp();
  const [a, setA] = useState(initial);
  const reduced = usePrefersReducedMotion();
  const pal = REALITY_META[a.worldSlug as Reality]?.palette ?? REALITY_META.nocturne.palette;
  const stage = useRef<HTMLDivElement>(null);
  const objRef = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const pose = useRef<Pose>({ rx: -6, ry: 14, z: 1 });
  const sway = useRef(0);
  const raf = useRef(0);
  const lastTouch = useRef(0);
  const dragRef = useRef<{ x: number; y: number; rx: number; ry: number } | null>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [auto, setAuto] = useState(true);
  const active = useActive(stage);
  const can = a.discovered;

  // guests who found this object this session may examine it
  useEffect(() => {
    if (!signedIn && !initial.discovered && guestFound.includes(initial.slug)) {
      api<ArtifactDetail>(`/api/artifacts/${initial.slug}?preview=1`).then(setA).catch(() => undefined);
    }
  }, [signedIn, initial, guestFound]);

  const paint = useCallback(() => {
    const p = pose.current, el = objRef.current;
    if (!el) return;
    const ry = p.ry + sway.current;
    el.style.setProperty("--rx", `${p.rx.toFixed(2)}deg`); el.style.setProperty("--ry", `${ry.toFixed(2)}deg`); el.style.setProperty("--z", p.z.toFixed(3));
    el.style.setProperty("--sheen", `${(50 + ry * 1.6).toFixed(1)}%`);
    if (readout.current) readout.current.textContent = `Tilt ${Math.round(p.rx)}° / ${Math.round(ry)}° · ×${p.z.toFixed(1)}`;
  }, []);
  useEffect(() => { paint(); }, [paint, can]);

  // idle sway: an on-demand loop, running only when it can be seen and nothing else is moving the object
  useEffect(() => {
    if (reduced || !can || !auto || !active) return;
    let t0 = performance.now();
    const tick = (t: number) => {
      raf.current = requestAnimationFrame(tick);
      if (dragRef.current || pinch.current || t - lastTouch.current < 2500 || document.hidden) { t0 = t - sway.current * 40; return; }
      sway.current = Math.sin((t - t0) / 2400) * 12; paint();
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [reduced, can, auto, active, paint]);

  const set = useCallback((next: Partial<Pose>, fromUser = true) => {
    const p = pose.current;
    pose.current = { rx: clamp(next.rx ?? p.rx, -LIM.rx, LIM.rx), ry: clamp(next.ry ?? p.ry, -LIM.ry, LIM.ry), z: clamp(next.z ?? p.z, LIM.zMin, LIM.zMax) };
    if (fromUser) { lastTouch.current = performance.now(); sway.current = 0; }
    paint();
  }, [paint]);
  const nudge = useCallback((drx: number, dry: number, dz: number) => { const p = pose.current; set({ rx: p.rx + drx, ry: p.ry + dry, z: p.z + dz }); }, [set]);
  const reset = useCallback(() => { sway.current = 0; set({ rx: -6, ry: 14, z: 1 }); }, [set]);

  const onDown = (e: React.PointerEvent) => {
    if (!can || (e.target as HTMLElement).closest("[data-ctl]")) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    if (pts.current.size === 1) { dragRef.current = { x: e.clientX, y: e.clientY, rx: pose.current.rx, ry: pose.current.ry }; setDragging(true); }
    if (pts.current.size === 2) { const [p, q] = [...pts.current.values()]; pinch.current = { d: Math.hypot(p.x - q.x, p.y - q.y) || 1, z: pose.current.z }; dragRef.current = null; }
  };
  const onMove = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2 && pinch.current) { const [p, q] = [...pts.current.values()]; set({ z: pinch.current.z * (Math.hypot(p.x - q.x, p.y - q.y) / pinch.current.d) }); return; }
    const d = dragRef.current; if (!d) return;
    set({ rx: d.rx - (e.clientY - d.y) * 0.25, ry: d.ry + (e.clientX - d.x) * 0.3 });
  };
  const onUp = (e: React.PointerEvent) => {
    pts.current.delete(e.pointerId);
    if (pts.current.size < 2) pinch.current = null;
    if (pts.current.size === 0) { dragRef.current = null; setDragging(false); }
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (!can) return;
    const p = pose.current, s = 6;
    const m: Record<string, () => void> = {
      ArrowLeft: () => set({ ry: p.ry - s }), ArrowRight: () => set({ ry: p.ry + s }), ArrowUp: () => set({ rx: p.rx + s }), ArrowDown: () => set({ rx: p.rx - s }),
      "+": () => set({ z: p.z + 0.2 }), "=": () => set({ z: p.z + 0.2 }), "-": () => set({ z: p.z - 0.2 }), "0": reset, " ": () => setAuto((v) => !v),
    };
    if (m[e.key]) { e.preventDefault(); m[e.key](); }
  };

  const world = REALITY_META[a.worldSlug as Reality];
  const controls: { label: string; I: typeof ZoomIn; d: [number, number, number] | "reset" }[] = [
    { label: "Tilt left", I: ChevronLeft, d: [0, -8, 0] }, { label: "Tilt right", I: ChevronRight, d: [0, 8, 0] },
    { label: "Tilt up", I: ChevronUp, d: [8, 0, 0] }, { label: "Tilt down", I: ChevronDown, d: [-8, 0, 0] },
    { label: "Zoom in", I: ZoomIn, d: [0, 0, 0.3] }, { label: "Zoom out", I: ZoomOut, d: [0, 0, -0.3] }, { label: "Reset view", I: RotateCcw, d: "reset" },
  ];
  const press = (d: [number, number, number] | "reset") => { if (d === "reset") reset(); else nudge(d[0], d[1], d[2]); };

  return (
    <main id="main" className="page" style={worldVars(pal)}>
      <Link href="/artifacts" className="mono dim mb-6 inline-flex min-h-[44px] items-center gap-2 hover:text-ivory" data-cursor="hover"><ArrowLeft size={14} aria-hidden /> Collection</Link>
      <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <div
            ref={stage} tabIndex={can ? 0 : -1} role="group" data-dragging={dragging}
            aria-label={can ? `Inspection stage for ${a.name}. Arrow keys tilt, plus and minus zoom, zero resets, space pauses the idle sway.` : "Unrecovered object"}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey}
            className={`${css.vitrine} ${css.panel} flex aspect-square max-h-[640px] min-h-[320px] w-full select-none items-center justify-center overflow-hidden lg:aspect-[5/4]`}
            style={{ background: `radial-gradient(ellipse at 50% 38%, ${pal.surface}, ${pal.bg} 72%)`, cursor: can ? (dragging ? "grabbing" : "grab") : "default", touchAction: can ? "none" : "auto" }}
          >
            {/* gallery light: a cone from above and a lit plinth */}
            <div aria-hidden className={css.spotlight} style={{ background: `conic-gradient(from 180deg at 50% -8%, transparent 164deg, ${pal.accent}26 180deg, transparent 196deg), radial-gradient(ellipse at 50% 100%, ${pal.primary}22, transparent 55%)` }} />
            <div aria-hidden className="absolute inset-x-0 bottom-0 h-[26%]" style={{ background: `linear-gradient(180deg, transparent, ${pal.bg}cc)`, borderTop: `1px solid ${pal.primary}33` }} />
            <div aria-hidden className={css.floorGlow} style={{ background: `radial-gradient(ellipse, ${pal.accent}66, transparent 70%)`, transform: `translateX(-50%) scaleX(calc(1 - var(--zs, 0)))` }} />
            <div style={{ perspective: 900 }} className="relative">
              <div ref={objRef} style={{ transform: "rotateX(var(--rx,-6deg)) rotateY(var(--ry,14deg)) scale(var(--z,1))", transformStyle: "preserve-3d", willChange: can ? "transform" : undefined }}>
                <ArtifactGlyph kind={a.glyph} tone={pal.primary} accent={pal.accent} locked={!can} className="h-[min(62vw,340px)] w-[min(62vw,340px)]" />
                {can && <div aria-hidden className="pointer-events-none absolute inset-[8%] mix-blend-soft-light" style={{ background: `linear-gradient(105deg, transparent calc(var(--sheen,50%) - 14%), rgba(255,255,255,.55) var(--sheen,50%), transparent calc(var(--sheen,50%) + 14%))` }} />}
              </div>
            </div>
            <div aria-hidden className="mono absolute left-4 top-3 dim">{a.designation}</div>
            <div className="mono absolute bottom-3 left-4 right-4 flex justify-between gap-3 dim">
              <span>{can ? "Drag to tilt · pinch to zoom" : "Signal lost"}</span>
              {can && <span ref={readout} aria-hidden />}
            </div>
          </div>
          {can && (
            <div data-ctl role="toolbar" aria-label="Inspection controls" className="mt-2 flex flex-wrap gap-1">
              {controls.map(({ label, I, d }) => <button key={label} type="button" data-ctl aria-label={label} onClick={() => press(d)} className={css.ctl}><I size={18} aria-hidden /></button>)}
              {!reduced && <button type="button" data-ctl aria-label={auto ? "Pause idle sway" : "Resume idle sway"} aria-pressed={!auto} onClick={() => setAuto((v) => !v)} className={css.ctl}>{auto ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}</button>}
            </div>
          )}
        </div>

        <section aria-labelledby="art-title">
          <div className="mono" style={{ color: pal.accent }}>{a.designation} · {world?.name}</div>
          {can ? (
            <>
              <h1 id="art-title" className="display mt-2 text-[clamp(2.2rem,6vw,4.4rem)] break-words">{a.name}</h1>
              <div className="mono dim mt-3">{a.classification}{a.isReward ? " · Reward" : ""}</div>
              <p className="prose-lore mt-6">{a.description}</p>
              <h2 className="mono mt-8 dim">Provenance</h2>
              <p className="mt-2 leading-relaxed dim">{a.history}</p>
              <dl className="mt-8 grid grid-cols-1 gap-4 border-t border-ivory/15 pt-5 sm:grid-cols-2">
                <div><dt className="mono dim">Recovered at</dt><dd className="mt-1">{a.locationName ? <Link className="underline decoration-ivory/30 underline-offset-4" href={`/worlds/${a.worldSlug}/locations/${a.locationSlug}`}>{a.locationName}</Link> : "A sealed vault"}</dd></div>
                <div><dt className="mono dim">Catalogued</dt><dd className="mt-1">{a.discoveredAt ? new Date(a.discoveredAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "This session"}</dd></div>
              </dl>
              {a.connectedMysteries.length > 0 && (
                <div className="mt-8">
                  <h2 className="mono dim">Connected mysteries</h2>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {a.connectedMysteries.map((m) => <li key={m.slug}><Link className={`${css.panel} inline-flex min-h-[44px] items-center px-4 py-2 text-sm`} href={`/mysteries/${m.slug}`} data-cursor="hover">{m.title}</Link></li>)}
                  </ul>
                </div>
              )}
              {!signedIn && <p className="mono mt-8 text-gold">Guest preview — <Link href="/register" className="underline">create an account</Link> to keep this object.</p>}
            </>
          ) : (
            <>
              <h1 id="art-title" className="display mt-2 text-[clamp(2.2rem,6vw,4.4rem)]">Unrecovered</h1>
              <p className="mt-6 flex items-start gap-3 dim"><Lock size={18} className="mt-1 shrink-0" aria-hidden />This object has not been found. Explore the {world?.name} locations and look for what the city is hiding.</p>
              <div className="mt-6"><Link href={`/atlas?r=${a.worldSlug}`} className="btn btn-sm" data-cursor="hover">Open the Atlas</Link></div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
