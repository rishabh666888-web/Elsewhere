"use client";
import { useEffect, useRef } from "react";
import { REALITIES, REALITY_META } from "@/lib/realities";
import { useAudio } from "@/components/providers/Audio";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";
import { clamp01, signalMinute, useInView, useScrollProgress } from "./fx";
import s from "./landing.module.css";

const BEATS = [
  { at: "03:14", text: "In Observatory 09 the Engine begins to synchronise every clock in Meridian.", s: 0.0, e: 0.3 },
  { at: "03:16", text: "Three cities are still one city. Every window is lit. Every sunrise is on schedule.", s: 0.26, e: 0.6 },
  { at: "03:17", text: "Time forks. The trains keep their timetable. The forest keeps the hour. The sea keeps the signal.", s: 0.56, e: 0.86 },
  { at: "After", text: "Every world still says it is 03:17. One voice is on all three recordings.", s: 0.82, e: 1.2 },
] as const;
const TRACE = REALITIES.map((r) => REALITY_META[r].palette.accent);

/**
 * Beat 4. A pinned (CSS sticky) scene scrubbed by scroll: three rings converge, the lens comes into focus,
 * and three out-of-phase signals lock into one. The trace is drawn on a small capped canvas, only while on screen,
 * and its amplitude breathes with the real audio engine when sound is on.
 */
export function SignalScene() {
  const reduced = usePrefersReducedMotion();
  const audio = useAudio();
  const sec = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const progress = useRef(reduced ? 1 : 0);
  const audioRef = useRef(audio); useEffect(() => { audioRef.current = audio; });
  const inView = useInView(sec, "100px");

  useScrollProgress(sec, "sticky", !reduced, (p) => {
    progress.current = p;
    if (clock.current) { const t = `03:${signalMinute(p)}`; if (clock.current.textContent !== t) clock.current.textContent = t; }
  });

  useEffect(() => {
    const cv = canvas.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    let w = 0, h = 0, raf = 0, lvl = 0;
    const size = () => { const r = cv.getBoundingClientRect(); const dpr = Math.min(1.5, window.devicePixelRatio || 1); w = Math.max(1, Math.round(r.width * dpr)); h = Math.max(1, Math.round(r.height * dpr)); cv.width = w; cv.height = h; };
    const ro = new ResizeObserver(size); ro.observe(cv); size();
    const draw = (t: number) => {
      const q = clamp01((progress.current - 0.2) / 0.62); // 0 = three signals drifting apart, 1 = locked together
      const a = audioRef.current; lvl += ((a.enabled ? a.getLevel() : 0) - lvl) * 0.2;
      ctx.clearRect(0, 0, w, h); ctx.globalCompositeOperation = "lighter"; ctx.lineWidth = Math.max(1.2, w / 420); ctx.lineJoin = "round";
      const amp = h * (0.09 + 0.05 * q + lvl * 0.12), secs = t / 1000;
      TRACE.forEach((col, k) => {
        ctx.strokeStyle = col; ctx.globalAlpha = 0.85; ctx.beginPath();
        const phase = (k - 1) * 2.1 * (1 - q), freq = 2.2 + (k - 1) * 0.9 * (1 - q), yoff = (k - 1) * h * 0.14 * (1 - q);
        for (let x = 0; x <= w; x += 4) {
          const u = x / w, env = Math.sin(Math.PI * u);
          const spike = q > 0.85 ? Math.exp(-Math.pow((u - 0.5) / 0.018, 2)) * (q - 0.85) * 6 : 0;
          const y = h / 2 + yoff + (Math.sin(u * Math.PI * 2 * freq + phase + secs * 0.9) * amp * env) - spike * h * 0.34;
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      });
    };
    if (reduced) { draw(0); return () => ro.disconnect(); }
    const loop = (t: number) => { raf = requestAnimationFrame(loop); if (inView.current) draw(t); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [reduced, inView]);

  return (
    <section ref={sec} aria-labelledby="sig-h" className={s.signal} data-reduced={reduced} data-inview="true" style={reduced ? ({ "--p": 1 } as React.CSSProperties) : undefined}>
      <div className={s.signalSticky}>
        <div aria-hidden className={s.signalRings}>{REALITIES.map((r, i) => <i key={r} style={{ "--i": i, borderColor: REALITY_META[r].palette.accent } as React.CSSProperties} />)}</div>
        <div className={s.signalGrid}>
          <div className={s.signalCopy}>
            <h2 id="sig-h" className={s.h2}>A signal at <span ref={clock} className={s.clock}>{reduced ? "03:17" : "03:14"}</span></h2>
            <ol className={s.beats}>
              {BEATS.map((b) => (
                <li key={b.at} className={s.beat} style={{ "--s": b.s, "--e": b.e } as React.CSSProperties}><b>{b.at}</b><span>{b.text}</span></li>
              ))}
            </ol>
          </div>
          <div className={s.signalLens}>
            <div className={s.signalGlass}>
              <canvas ref={canvas} aria-hidden className={s.signalCanvas} />
              <span aria-hidden className={s.signalMark}>317</span>
            </div>
            <p className={s.signalCap} role="status">
              {audio.enabled ? "Live: this trace moves with the sound you are hearing." : <>Illustrative signal. <button type="button" className={s.linkBtn} onClick={() => void audio.enable()} data-cursor="hover">Turn on sound to hear it</button>.</>}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
