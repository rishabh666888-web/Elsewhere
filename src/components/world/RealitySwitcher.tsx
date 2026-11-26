"use client";
import { REALITIES, REALITY_META, type Reality } from "@/lib/realities";
import { useQuality } from "@/components/performance-v2/useQuality";
import css from "@/styles/atlas-v2.module.css";

/**
 * The reality dial: a radio group styled as a three-position tuner. Arrow keys / Home / End move between realities.
 * v2: the active pill is a single transform-driven element (no layout animation), the dial carries each world's
 * epithet and colour, and every segment is ≥56px tall for touch. Props are unchanged.
 */
export function RealitySwitcher({ value, onChange, className = "" }: { value: Reality; onChange: (r: Reality, origin: { x: number; y: number }) => void; className?: string }) {
  const { tier } = useQuality();
  const idx = REALITIES.indexOf(value);
  const fire = (r: Reality, el: HTMLElement) => { const b = el.getBoundingClientRect(); onChange(r, { x: b.left + b.width / 2, y: b.top + b.height / 2 }); };
  const onKey = (e: React.KeyboardEvent) => {
    const n = REALITIES.length;
    const next = e.key === "ArrowRight" || e.key === "ArrowDown" ? REALITIES[(idx + 1) % n] : e.key === "ArrowLeft" || e.key === "ArrowUp" ? REALITIES[(idx + n - 1) % n] : e.key === "Home" ? REALITIES[0] : e.key === "End" ? REALITIES[n - 1] : null;
    if (!next) return;
    e.preventDefault();
    const el = (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-r="${next}"]`)!;
    fire(next, el); el.focus();
  };
  const accent = REALITY_META[value].palette.accent;
  return (
    <div role="radiogroup" aria-label="Reality" onKeyDown={onKey} data-blur={tier === "high"} className={`${css.panel} ${css.dial} p-1 ${className}`} style={{ ["--w-primary" as string]: accent }}>
      <span aria-hidden className={css.dialPill} style={{ transform: `translateX(${idx * 100}%)`, background: accent }} />
      {REALITIES.map((r) => {
        const m = REALITY_META[r], active = r === value;
        return (
          <button
            key={r} type="button" data-r={r} role="radio" aria-checked={active} tabIndex={active ? 0 : -1} data-cursor="hover" className={css.dialBtn}
            onClick={(e) => fire(r, e.currentTarget)} style={{ color: active ? "#080b12" : undefined }}
          >
            <span className="mono flex items-center gap-1.5 text-[0.62rem] opacity-80"><span aria-hidden className={css.swatch} style={{ background: active ? "#080b12" : m.palette.accent }} />{m.n}</span>
            <span className="font-[family-name:var(--font-display)] text-[1.05rem] leading-none tracking-[0.08em] sm:text-[1.25rem]">{m.name}</span>
            <span className="mono mt-0.5 hidden text-[0.56rem] uppercase tracking-[0.12em] opacity-70 lg:block">{m.epithet.replace(/^The /, "")}</span>
          </button>
        );
      })}
    </div>
  );
}
