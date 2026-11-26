"use client";
import { useEffect, useId, useRef, useState } from "react";
import { REALITIES, REALITY_META, type Reality } from "@/lib/realities";
import { WorldScene } from "@/components/scenes/WorldScene";
import { useAudio } from "@/components/providers/Audio";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";
import { useInView } from "./fx";
import { WORLD_COPY } from "./worldCopy";
import s from "./landing.module.css";

const RING = "MERIDIAN · 41.317°N 02.031°E · SEAM BEARING 317 · 03:17 · NOT ON ANY MAP · ";

/**
 * The observatory aperture: a lens onto the current reality, framed by instrument rings.
 * Pointer variables (--px/--py/--mx/--my) are written by the hero and inherited here. Depth comes from layers (sky → far/mid/near silhouettes → weather → glass glare → rings) that shift with the pointer,
 * not from a 3D renderer, so it is identical and cheap on every device. Switching reality wipes the new view in from the centre.
 */
export function Aperture({ reality }: { reality: Reality }) {
  const reduced = usePrefersReducedMotion();
  const audio = useAudio();
  const root = useRef<HTMLDivElement>(null);
  const pathId = useId().replace(/:/g, "");
  const inView = useInView(root, "0px");

  // keep the previous view mounted just long enough for the wipe, never more than two scenes at once
  const [st, setSt] = useState({ cur: reality, prev: null as Reality | null, n: 0 });
  if (st.cur !== reality) setSt({ cur: reality, prev: st.cur, n: st.n + 1 });
  useEffect(() => {
    if (!st.prev) return;
    const t = setTimeout(() => setSt((x) => ({ ...x, prev: null })), 1100);
    return () => clearTimeout(t);
  }, [st.prev, st.n]);

  // audio-reactive glow: only while sound is on, the aperture is on screen, and motion is allowed
  useEffect(() => {
    const el = root.current; if (!el || !audio.enabled || reduced) return;
    let raf = 0, last = 0, smooth = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 40 || !inView.current) return; last = t;
      smooth += (audio.getLevel() - smooth) * 0.25;
      el.style.setProperty("--lvl", smooth.toFixed(3));
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); el.style.setProperty("--lvl", "0"); };
  }, [audio, audio.enabled, reduced, inView]);

  const layer = (r: Reality, key: string, cls: string) => {
    const m = REALITY_META[r], c = WORLD_COPY[r];
    return <div key={key} className={cls}><WorldScene theme={c.theme} atmosphere={c.atmosphere} palette={m.palette} seed={`hero-${r}`} detail="full" className="h-full w-full" /></div>;
  };

  return (
    <div ref={root} className={s.aperture} data-reality={reality} aria-hidden>
      <div className={s.apGlow} />
      <svg viewBox="0 0 1000 1000" className={s.apRings}>
        <defs><path id={pathId} d="M500 500 m-452 0 a452 452 0 1 1 904 0 a452 452 0 1 1 -904 0" /></defs>
        <g className={s.ringSlow}>
          {Array.from({ length: 120 }, (_, i) => <line key={i} x1="500" y1="14" x2="500" y2={i % 10 === 0 ? 38 : i % 5 === 0 ? 30 : 24} stroke={i % 10 === 0 ? "var(--w-accent)" : "rgba(241,237,227,.4)"} strokeWidth={i % 10 === 0 ? 2 : 1} transform={`rotate(${i * 3} 500 500)`} />)}
        </g>
        <g className={s.ringRev}>
          <circle cx="500" cy="500" r="426" fill="none" stroke="var(--color-gold)" strokeOpacity=".7" strokeDasharray="1 11" strokeWidth="2.5" strokeLinecap="round" />
          <text className={s.ringText}><textPath href={`#${pathId}`} startOffset="0">{RING.repeat(2)}</textPath></text>
        </g>
        <circle cx="500" cy="500" r="392" fill="none" stroke="rgba(241,237,227,.22)" />
        <g className={s.ringFast}>{REALITIES.map((r, i) => <path key={r} d="M500 96 l9 14 l-9 14 l-9 -14z" fill={REALITY_META[r].palette.accent} opacity={r === reality ? 1 : 0.35} transform={`rotate(${i * 120} 500 500)`} style={{ transition: "opacity .8s" }} />)}</g>
      </svg>

      <div className={s.lensWrap}>
        <div className={s.lens}>
          <div className={s.lensScene}>
            {st.prev && layer(st.prev, `p${st.n}`, s.layerOld)}
            {layer(st.cur, `c${st.n}`, st.n === 0 ? s.layerFirst : s.layerNew)}
          </div>
          <div className={s.motifRain} data-on={reality === "nocturne"} />
          <div className={s.motifRays} data-on={reality === "verdant"} />
          <div className={s.motifCaustic} data-on={reality === "abyss"} />
          <div className={s.lensGlare} />
          <div className={s.lensEdge} />
        </div>
        <i className={`${s.refract} ${s.refractA}`} /><i className={`${s.refract} ${s.refractB}`} />
      </div>
    </div>
  );
}
