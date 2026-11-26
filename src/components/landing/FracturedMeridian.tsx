"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { REALITIES, REALITY_META, type Reality } from "@/lib/realities";
import { CityMap } from "@/components/scenes/CityMap";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";
import { LazyMount, moveSplit, nearestDivider, tween, useInView } from "./fx";
import s from "./landing.module.css";

// The fracture is jagged, not straight: the same offsets (in % of stage width) cut the layers and draw the seam.
const JAG_Y = [0, 17, 34, 52, 70, 86, 100];
const JAG_X = [0.6, -0.5, 0.8, -0.7, 0.4, -0.6, 0.5];
const edge = (v: string) => JAG_Y.map((y, i) => `calc(var(${v}) + ${JAG_X[i]}%) ${y}%`);
const CLIP_MID = `polygon(${[...edge("--x1"), ...edge("--x2").reverse()].join(",")})`;
const CLIP_RIGHT = `polygon(${[...edge("--x2"), "100% 100%", "100% 0%"].join(",")})`;
const SEAM = JAG_Y.map((y, i) => `${2 + JAG_X[i]},${y}`).join(" ");

const NOTES: Record<Reality, string> = {
  nocturne: "The night train still leaves on time, to a platform that has no end.",
  verdant: "The same streets, roofed in canopy. Something is still counting footsteps.",
  abyss: "The same streets under a kilometre of water, lit by what is left of the grid.",
};

/** Beat 2. One city seen through three realities, cut by two draggable fractures. Pointer, touch and keyboard all move the same two dividers. */
export function FracturedMeridian() {
  const reduced = usePrefersReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const split = useRef<[number, number]>([33, 67]);
  const drag = useRef<0 | 1 | null>(null);
  const touched = useRef(false);
  const stopDemo = useRef<(() => void) | null>(null);
  const inView = useInView(stage, "0px");
  const [now, setNow] = useState<[number, number]>([33, 67]); // for aria-valuenow only; updated on release, not per frame

  const paint = useCallback((v: [number, number]) => {
    split.current = v;
    stage.current?.style.setProperty("--x1", `${v[0].toFixed(2)}%`);
    stage.current?.style.setProperty("--x2", `${v[1].toFixed(2)}%`);
  }, []);
  const commit = useCallback(() => setNow([Math.round(split.current[0]), Math.round(split.current[1])]), []);
  const takeOver = () => { touched.current = true; stopDemo.current?.(); stopDemo.current = null; };

  const pct = (e: { clientX: number }) => { const r = stage.current!.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * 100; };
  const onDown = (e: React.PointerEvent) => {
    takeOver();
    const at = pct(e); drag.current = nearestDivider(split.current, at);
    stage.current!.setPointerCapture(e.pointerId);
    paint(moveSplit(split.current, drag.current, at));
  };
  const onMove = (e: React.PointerEvent) => { if (drag.current !== null) paint(moveSplit(split.current, drag.current, pct(e))); };
  const onUp = () => { if (drag.current !== null) { drag.current = null; commit(); } };
  const onKey = (which: 0 | 1) => (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2;
    const d = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -step : e.key === "ArrowRight" || e.key === "ArrowUp" ? step : 0;
    if (!d) return;
    e.preventDefault(); takeOver();
    paint(moveSplit(split.current, which, split.current[which] + d)); commit();
  };

  // an invitation to play: one slow sweep the first time the stage is on screen, abandoned the instant the visitor touches it
  useEffect(() => {
    const el = stage.current; if (!el || reduced) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || e.intersectionRatio < 0.5 || touched.current || stopDemo.current) return;
      const a = tween(0, 1, 4200, (t) => {
        const k = Math.sin(t * Math.PI);
        paint(moveSplit(moveSplit([33, 67], 1, 67 + k * 20), 0, 33 - k * 21));
      }, (x) => x, () => { stopDemo.current = null; commit(); });
      stopDemo.current = a;
      io.disconnect();
    }, { threshold: [0.5] });
    io.observe(el);
    return () => { io.disconnect(); stopDemo.current?.(); };
  }, [reduced, paint, commit]);

  const labels: [Reality, string, string][] = [["nocturne", "left", "3%"], ["verdant", "mid", "calc(var(--x1) + 2.5%)"], ["abyss", "right", "calc(var(--x2) + 2.5%)"]];

  return (
    <section aria-labelledby="frac-h" className={s.sec}>
      <div className={s.secHead}>
        <h2 id="frac-h" className={s.h2}>One city, cut three ways.</h2>
        <p className={s.secLede}>Meridian exists three times, on the same coordinates. Drag the fractures to see what each reality did with the same streets.</p>
      </div>

      <div className={s.fracFrame}>
        <div
          ref={stage} className={s.frac} data-inview="true" style={{ "--x1": "33%", "--x2": "67%" } as React.CSSProperties}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        >
          <LazyMount className={s.fracMaps} rootMargin="900px">
            <div className={s.fracLayer}><CityMap reality="nocturne" particles={false} /></div>
            <div className={s.fracLayer} style={{ clipPath: CLIP_MID }}><CityMap reality="verdant" particles={false} /></div>
            <div className={s.fracLayer} style={{ clipPath: CLIP_RIGHT }}><CityMap reality="abyss" particles={false} /></div>
          </LazyMount>

          {(["--x1", "--x2"] as const).map((v, i) => (
            <div key={v} className={s.seam} style={{ left: `var(${v})` }}>
              <svg aria-hidden viewBox="0 0 4 100" preserveAspectRatio="none" className={s.seamLine}><polyline points={SEAM} fill="none" stroke="rgba(241,237,227,.9)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /><polyline points={SEAM} fill="none" stroke="var(--color-cyan)" strokeWidth="6" strokeOpacity=".25" vectorEffect="non-scaling-stroke" /></svg>
              <button
                type="button" role="slider" className={s.grip} data-cursor="hover" onKeyDown={onKey(i as 0 | 1)}
                aria-label={`Fracture between ${REALITY_META[REALITIES[i]].name} and ${REALITY_META[REALITIES[i + 1]].name}`}
                aria-orientation="horizontal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={now[i]} aria-valuetext={`${now[i]}% across the city`}
              ><span aria-hidden /></button>
            </div>
          ))}

          {labels.map(([r, key, left]) => (
            <div key={key} aria-hidden className={s.fracLabel} data-w={key} style={{ left, color: REALITY_META[r].palette.ink }}>
              <b style={{ color: REALITY_META[r].palette.accent }}>{REALITY_META[r].name}</b><span>{REALITY_META[r].epithet}</span>
            </div>
          ))}
        </div>
      </div>

      <ul className={s.fracNotes}>
        {REALITIES.map((r) => <li key={r} style={{ borderColor: REALITY_META[r].palette.accent }}><b style={{ color: REALITY_META[r].palette.accent }}>{REALITY_META[r].name}</b> {NOTES[r]}</li>)}
      </ul>
      <p className="sr-only">Two sliders move the fractures. Use the left and right arrow keys, or hold Shift for larger steps.</p>
    </section>
  );
}
