"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { tween } from "./fx";
import s from "./landing.module.css";

const STEPS = ["Investigate", "Manipulate", "Solve", "Reveal"] as const;
type Step = (typeof STEPS)[number];
const MARK = { x: 66, y: 142 }; // where the etched 317 sits on the clock plate (viewBox units)
const EVIDENCE = [
  { id: "ticket", label: "Rail ticket", detail: "Departs 03:17", ok: true },
  { id: "clock", label: "Brass clock", detail: "Stopped at 03:17", ok: true },
  { id: "ledger", label: "Final ledger", detail: "Departed 03:17", ok: true },
  { id: "chart", label: "Harbour chart", detail: "Bearing 41°", ok: false },
] as const;

function Clock({ minute, hour = 3, lit = false }: { minute: number; hour?: number; lit?: boolean }) {
  const hA = (hour % 12) * 30 + minute * 0.5, mA = minute * 6;
  return (
    <svg viewBox="0 0 200 200" className={s.clockSvg} aria-hidden>
      <circle cx="100" cy="100" r="92" fill="#0d1320" stroke={lit ? "var(--color-cyan)" : "var(--color-gold)"} strokeWidth="2" style={{ transition: "stroke .4s" }} />
      <circle cx="100" cy="100" r="82" fill="none" stroke="rgba(241,237,227,.15)" />
      {Array.from({ length: 60 }, (_, i) => <line key={i} x1="100" y1="12" x2="100" y2={i % 5 === 0 ? 24 : 17} stroke="rgba(241,237,227,.6)" strokeWidth={i % 5 === 0 ? 2 : 1} transform={`rotate(${i * 6} 100 100)`} />)}
      <line x1="100" y1="100" x2="100" y2="54" stroke="var(--color-ivory)" strokeWidth="5" strokeLinecap="round" transform={`rotate(${hA} 100 100)`} />
      <line x1="100" y1="100" x2="100" y2="28" stroke={lit ? "var(--color-cyan)" : "var(--color-ivory)"} strokeWidth="3" strokeLinecap="round" transform={`rotate(${mA} 100 100)`} style={{ transition: "stroke .4s" }} />
      <circle cx="100" cy="100" r="5" fill="var(--color-gold)" />
    </svg>
  );
}

/**
 * Beat 5. A four-step taste of the method. Everything here is an illustrative preview with its own tiny state:
 * it does not touch the game, the database or any account, and it says so on the page.
 */
export function ExplorationPreview() {
  const [step, setStep] = useState<Step>("Investigate");
  const [found, setFound] = useState(false);
  const [minute, setMinute] = useState(43);
  const [picked, setPicked] = useState<string[]>([]);
  const lens = useRef<HTMLDivElement>(null);
  const cancel = useRef<(() => void) | null>(null);

  const solved = EVIDENCE.filter((e) => e.ok).every((e) => picked.includes(e.id)) && !picked.includes("chart");
  const wrong = picked.includes("chart");
  const tuned = minute === 17;

  const setLens = (x: number, y: number) => { lens.current?.style.setProperty("--lx", `${x}px`); lens.current?.style.setProperty("--ly", `${y}px`); };
  const markPx = () => { const r = lens.current!.getBoundingClientRect(); return { x: (MARK.x / 200) * r.width, y: (MARK.y / 200) * r.height }; };
  const onLens = (e: React.PointerEvent) => {
    cancel.current?.(); const r = lens.current!.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top; setLens(x, y);
    const m = markPx(); if (Math.hypot(x - m.x, y - m.y) < r.width * 0.11) setFound(true);
  };
  const examine = () => { // the keyboard / one-tap path: the lens glides to the mark by itself
    const r = lens.current!.getBoundingClientRect(), m = markPx(); const x0 = r.width * 0.5, y0 = r.height * 0.5;
    cancel.current?.(); cancel.current = tween(0, 1, 900, (t) => setLens(x0 + (m.x - x0) * t, y0 + (m.y - y0) * t), undefined, () => setFound(true));
  };
  const onTab = (e: React.KeyboardEvent) => {
    const i = STEPS.indexOf(step), n = e.key === "ArrowRight" ? (i + 1) % 4 : e.key === "ArrowLeft" ? (i + 3) % 4 : e.key === "Home" ? 0 : e.key === "End" ? 3 : -1;
    if (n < 0) return; e.preventDefault(); setStep(STEPS[n]);
    (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-step="${STEPS[n]}"]`)?.focus();
  };

  return (
    <section aria-labelledby="how-h" className={s.sec}>
      <div className={s.secHead}>
        <h2 id="how-h" className={s.h2}>How an investigation goes.</h2>
        <p className={s.secLede}>Look closely, move things, prove what you found, and the world answers. Try each step on one object from the Atlas.</p>
      </div>
      <div className={s.how}>
        <div className={s.howTabs} role="tablist" aria-label="Investigation steps" onKeyDown={onTab}>
          {STEPS.map((t, i) => (
            <button key={t} type="button" role="tab" id={`tab-${t}`} data-step={t} aria-selected={step === t} aria-controls="how-panel" tabIndex={step === t ? 0 : -1} data-cursor="hover" className={s.howTab} onClick={() => setStep(t)}>
              <span aria-hidden>{i + 1}</span>{t}
            </button>
          ))}
        </div>
        <div id="how-panel" role="tabpanel" aria-labelledby={`tab-${step}`} className={s.howStage}>
          <span className={s.previewTag}>Preview. Illustrative only, not live gameplay.</span>

          {(step === "Investigate" || step === "Manipulate") && (
            <div className={s.howClockRow}>
              <div ref={lens} className={s.howClock} data-find={step === "Investigate"} data-found={found} onPointerMove={step === "Investigate" ? onLens : undefined}>
                <Clock minute={step === "Investigate" ? 43 : minute} lit={step === "Manipulate" && tuned} />
                {step === "Investigate" && (
                  <div aria-hidden className={s.howLens}>
                    <svg viewBox="0 0 200 200" className={s.clockSvg}><text x={MARK.x} y={MARK.y} textAnchor="middle" className={s.etch}>317</text></svg>
                  </div>
                )}
              </div>
              <div className={s.howCopy}>
                {step === "Investigate" ? (
                  <>
                    <p>A brass clock, stopped. Something is cut into the plate. Move the lens across the face to find it.</p>
                    <button type="button" className="btn btn-sm btn-ghost" onClick={examine} data-cursor="hover">Examine the clock</button>
                    <p role="status" className={s.howStatus}>{found ? "Found: three digits etched under the six. 317." : "Nothing found yet."}</p>
                    {found && <button type="button" className="btn btn-sm" onClick={() => setStep("Manipulate")} data-cursor="hover">Next: Manipulate</button>}
                  </>
                ) : (
                  <>
                    <p>The mechanism still turns. Set the minute hand to the number you found.</p>
                    <label className={s.howSlider}><span>Minute hand: {String(minute).padStart(2, "0")}</span><input type="range" min={0} max={59} value={minute} onChange={(e) => setMinute(Number(e.target.value))} aria-label="Minute hand" /></label>
                    <p role="status" className={s.howStatus}>{tuned ? "Click. The plate warms. It is 03:17 again." : "The hands are not yet in agreement with the mark."}</p>
                    {tuned && <button type="button" className="btn btn-sm" onClick={() => setStep("Solve")} data-cursor="hover">Next: Solve</button>}
                  </>
                )}
              </div>
            </div>
          )}

          {step === "Solve" && (
            <div className={s.howCopy}>
              <p>Four objects from the same night. Choose the ones that agree with each other.</p>
              <div className={s.evidence} role="group" aria-label="Evidence">
                {EVIDENCE.map((e) => {
                  const on = picked.includes(e.id);
                  return <button key={e.id} type="button" aria-pressed={on} data-cursor="hover" className={s.evItem} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== e.id) : [...p, e.id]))}><b>{e.label}</b><span>{e.detail}</span></button>;
                })}
              </div>
              <p role="status" className={s.howStatus}>{solved ? "Pattern confirmed: three objects, one minute." : wrong ? "One of these doesn’t belong. Check the times." : `${picked.length} of 3 matched so far.`}</p>
              {solved && <button type="button" className="btn btn-sm" onClick={() => setStep("Reveal")} data-cursor="hover">Next: Reveal</button>}
            </div>
          )}

          {step === "Reveal" && (
            <div className={s.reveal}>
              <p className={s.revealLine}>The sunrise was not lost; it was interrupted at 03:17.</p>
              <p className={s.howStatus}>This is a line from a real case file, shown here as a preview of what solving unlocks.</p>
              <Link href="/mysteries" className="btn btn-sm" data-cursor="hover">Open the real investigations</Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
