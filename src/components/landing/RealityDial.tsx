"use client";
import { useRef } from "react";
import { REALITIES, REALITY_META, type Reality } from "@/lib/realities";
import s from "./landing.module.css";

/** The tuning dial: NOCTURNE / VERDANT / ABYSS. A radio group (arrow keys, Home, End) with a needle that swings to the chosen reality. */
export function RealityDial({ value, onChange }: { value: Reality; onChange: (r: Reality) => void }) {
  const group = useRef<HTMLDivElement>(null);
  const i = REALITIES.indexOf(value);
  const onKey = (e: React.KeyboardEvent) => {
    let n = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % 3;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i + 2) % 3;
    else if (e.key === "Home") n = 0; else if (e.key === "End") n = 2;
    if (n < 0) return;
    e.preventDefault(); onChange(REALITIES[n]);
    group.current?.querySelector<HTMLElement>(`[data-r="${REALITIES[n]}"]`)?.focus();
  };
  return (
    <div className={s.dial}>
      <svg aria-hidden viewBox="0 0 48 48" className={s.dialNeedle}>
        <circle cx="24" cy="24" r="22" fill="none" stroke="rgba(241,237,227,.3)" />
        {Array.from({ length: 24 }, (_, k) => <line key={k} x1="24" y1="3" x2="24" y2={k % 8 === 0 ? 8 : 5.5} stroke="rgba(241,237,227,.45)" transform={`rotate(${k * 15} 24 24)`} />)}
        <g style={{ transformOrigin: "24px 24px", transform: `rotate(${(i - 1) * 62}deg)`, transition: "transform .9s cubic-bezier(.3,1.4,.4,1)" }}>
          <path d="M24 7 L27 24 L24 28 L21 24Z" fill="var(--w-accent)" /><circle cx="24" cy="24" r="2" fill="#080b12" stroke="var(--color-gold)" />
        </g>
      </svg>
      <div ref={group} role="radiogroup" aria-label="Look through a reality" onKeyDown={onKey} className={s.dialGroup}>
        {REALITIES.map((r) => {
          const active = r === value;
          return (
            <button key={r} type="button" role="radio" aria-checked={active} tabIndex={active ? 0 : -1} data-r={r} data-cursor="hover" className={s.dialBtn} onClick={() => onChange(r)}>
              <span aria-hidden className={s.dialGem} style={{ background: REALITY_META[r].palette.accent }} />{REALITY_META[r].name}
            </button>
          );
        })}
        <span aria-hidden className={s.dialMark} style={{ transform: `translateX(${i * 100}%)` }} />
      </div>
    </div>
  );
}
