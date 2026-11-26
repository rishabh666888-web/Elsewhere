"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Gauge } from "lucide-react";
import { QUALITY_SETTINGS, type QualitySetting } from "@/lib/performance-v2";
import { useQuality } from "./useQuality";
import css from "./performance-v2.module.css";

const COPY: Record<QualitySetting, { name: string; desc: string }> = {
  auto: { name: "Auto", desc: "Picks for this device and eases off if the scene stutters. Never raises itself." },
  high: { name: "High", desc: "Full atmosphere: depth blur, dense particles, the long Reality Shift." },
  balanced: { name: "Balanced", desc: "Lighter particles and a shorter shift. Looks nearly identical, runs cooler." },
  low: { name: "Low", desc: "Still, beautiful scenes. Few particles, no ambient loops, instant-feeling shifts." },
};

/**
 * Visual quality picker (AUTO / HIGH / BALANCED / LOW). Self-contained: state lives in `lib/performance-v2`,
 * so it can be dropped into any layout (e.g. a global settings menu) with no props.
 */
export function QualityControl({ className = "", placement = "up", compact = false }: { className?: string; placement?: "up" | "down" | "left"; compact?: boolean }) {
  const { setting, tier, setSetting } = useQuality();
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); btn.current?.focus(); } };
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown);
    root.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    return () => { document.removeEventListener("keydown", onKey, true); document.removeEventListener("pointerdown", onDown); };
  }, [open]);

  const onRadioKey = (e: React.KeyboardEvent) => {
    const i = QUALITY_SETTINGS.indexOf(setting);
    const n = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!n) return;
    e.preventDefault();
    const next = QUALITY_SETTINGS[(i + n + QUALITY_SETTINGS.length) % QUALITY_SETTINGS.length];
    setSetting(next);
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-q="${next}"]`)?.focus());
  };

  return (
    <div ref={root} className={`${css.qc} ${className}`}>
      <button ref={btn} type="button" data-ctl aria-label={compact ? `Visual quality: ${setting === "auto" ? `Auto (${tier})` : COPY[setting].name}` : undefined} className={compact ? css.qcCompact : css.qcBtn} aria-expanded={open} aria-controls={id} aria-haspopup="true" onClick={() => setOpen((o) => !o)} data-cursor="hover">
        <Gauge size={15} aria-hidden />
        {!compact && <span>Quality · {setting === "auto" ? `Auto (${tier})` : COPY[setting].name}</span>}
      </button>
      {open && (
        <div id={id} data-ctl role="radiogroup" aria-label="Visual quality" onKeyDown={onRadioKey} className={`${css.qcPanel} ${placement === "up" ? css.qcUp : placement === "left" ? css.qcLeft : css.qcDown}`}>
          {QUALITY_SETTINGS.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={setting === s} data-q={s} tabIndex={setting === s ? 0 : -1} className={css.qcOpt} onClick={() => setSetting(s)}>
              <span className={css.qcDot} aria-hidden />
              <span><span className={css.qcName}>{COPY[s].name}</span><span className={css.qcDesc}>{COPY[s].desc}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
