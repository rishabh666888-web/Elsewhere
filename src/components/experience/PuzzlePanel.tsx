"use client";
import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Minus, Plus, RotateCcw, X } from "lucide-react";
import type { PuzzleFeedback, PuzzleSpec, SlotStatus } from "@/features/experience/types";

const tone: Record<SlotStatus, string> = { ok: "#6fe39a", close: "#f2c14e", off: "#ff6b7a" };

/** Generic, accessible puzzle surface for sequence / assign / dials. It only collects an answer; the server judges it. */
export function PuzzlePanel({ spec, accent, busy, feedback, onSubmit, onClose, onPreview }: {
  spec: PuzzleSpec; accent: string; busy: boolean; feedback: PuzzleFeedback | null;
  onSubmit: (payload: unknown) => void; onClose: () => void; onPreview?: (v: Record<string, number>) => void;
}) {
  const [seq, setSeq] = useState<string[]>([]);
  const [asg, setAsg] = useState<Record<string, string>>({});
  const initialDials = useMemo(() => (spec.kind === "dials" ? Object.fromEntries(spec.dials.map((d) => [d.id, d.min])) : {}), [spec]);
  const [vals, setVals] = useState<Record<string, number>>(initialDials);
  const [stale, setStale] = useState(false); // feedback applies to the previous answer until something changes

  useEffect(() => { onPreview?.(vals); }, [vals, onPreview]);
  useEffect(() => () => onPreview?.({}), [onPreview]);
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onClose]);

  const reset = () => { setSeq([]); setAsg({}); setVals(initialDials); setStale(true); };
  const touch = () => setStale(true);
  const per = !stale ? feedback?.perSlot : undefined;

  let ready = false, payload: unknown = {};
  if (spec.kind === "sequence") { ready = seq.length === spec.length; payload = { answer: seq }; }
  if (spec.kind === "assign") { ready = spec.slots.every((s) => asg[s.id]); payload = { answer: asg }; }
  if (spec.kind === "dials") { ready = true; payload = { values: vals }; }

  return (
    <motion.div role="dialog" aria-modal="true" aria-label={spec.title} className="fixed inset-0 z-[70] flex items-end justify-center p-3 md:items-center"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button aria-label="Close puzzle" className="absolute inset-0 bg-void/70 backdrop-blur-[2px]" onClick={onClose} />
      <div className="plate relative max-h-[88vh] w-full max-w-lg overflow-y-auto p-6 scroll-thin">
        <div className="flex items-start justify-between gap-3">
          <div><div className="mono" style={{ color: accent }}>{spec.title}</div><p className="prose-lore mt-1 text-[1.05rem]">{spec.prompt}</p></div>
          <button onClick={onClose} aria-label="Close" className="dim hover:text-cyan"><X size={18} /></button>
        </div>

        {spec.kind === "sequence" && (
          <div className="mt-5">
            <ol className="flex flex-wrap gap-2" aria-label="Your order">
              {Array.from({ length: spec.length }, (_, i) => {
                const id = seq[i]; const label = spec.options.find((o) => o.id === id)?.label;
                return (
                  <li key={i}>
                    <button disabled={!id || busy} onClick={() => { setSeq((s) => s.filter((_, j) => j !== i)); touch(); }}
                      aria-label={id ? `Position ${i + 1}: ${label}. Press to remove.` : `Position ${i + 1}: empty`}
                      className="mono min-h-11 min-w-[5.5rem] border px-3 py-2 text-left"
                      style={{ borderColor: per?.[i] ? tone[per[i] as SlotStatus] : id ? accent : "rgba(241,237,227,.25)", background: per?.[i] ? `${tone[per[i] as SlotStatus]}22` : "transparent" }}>
                      <span className="dim">{i + 1}.</span> {label ?? "—"}
                    </button>
                  </li>
                );
              })}
            </ol>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Choices">
              {spec.options.map((o) => {
                const used = !spec.allowRepeats && seq.includes(o.id);
                return <button key={o.id} disabled={busy || used || seq.length >= spec.length} onClick={() => { setSeq((s) => [...s, o.id]); touch(); }} className="mono min-h-11 border px-3 py-2 disabled:opacity-35" style={{ borderColor: "rgba(241,237,227,.3)" }}>{o.label}</button>;
              })}
            </div>
          </div>
        )}

        {spec.kind === "assign" && (
          <div className="mt-5 space-y-4">
            {spec.slots.map((s, i) => (
              <fieldset key={s.id}>
                <legend className="mono mb-1.5" style={{ color: per?.[i] ? tone[per[i] as SlotStatus] : undefined }}>{s.label}</legend>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={s.label}>
                  {spec.options.map((o) => {
                    const on = asg[s.id] === o.id; const taken = !!(spec.options.length === spec.slots.length && Object.entries(asg).some(([k, v]) => v === o.id && k !== s.id));
                    return <button key={o.id} role="radio" aria-checked={on} disabled={busy} onClick={() => { setAsg((a) => ({ ...a, [s.id]: o.id })); touch(); }} className="mono min-h-11 border px-3 py-2" style={{ borderColor: on ? accent : "rgba(241,237,227,.25)", background: on ? `${accent}26` : "transparent", opacity: taken ? 0.55 : 1 }}>{o.label}</button>;
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        )}

        {spec.kind === "dials" && (
          <div className="mt-5 space-y-5">
            {spec.dials.map((d, i) => {
              const v = vals[d.id] ?? d.min; const set = (n: number) => { setVals((x) => ({ ...x, [d.id]: Math.min(d.max, Math.max(d.min, n)) })); touch(); };
              return (
                <div key={d.id}>
                  <div className="flex items-baseline justify-between"><label htmlFor={`dial-${d.id}`} className="mono" style={{ color: per?.[i] ? tone[per[i] as SlotStatus] : undefined }}>{d.label}</label><output className="mono" style={{ color: accent }}>{String(v).padStart(2, "0")}{d.unit ?? ""}</output></div>
                  <div className="mt-1 flex items-center gap-2">
                    <button aria-label={`Decrease ${d.label}`} disabled={busy} onClick={() => set(v - d.step)} className="flex h-11 w-11 items-center justify-center border border-ink/30"><Minus size={16} /></button>
                    <input id={`dial-${d.id}`} type="range" min={d.min} max={d.max} step={d.step} value={v} disabled={busy} onChange={(e) => set(Number(e.target.value))} className="h-11 flex-1" style={{ accentColor: accent }} />
                    <button aria-label={`Increase ${d.label}`} disabled={busy} onClick={() => set(v + d.step)} className="flex h-11 w-11 items-center justify-center border border-ink/30"><Plus size={16} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <p role="status" aria-live="polite" className="mt-5 min-h-[1.5rem] text-[1.02rem]" style={{ color: feedback && !stale ? (feedback.ok ? tone.ok : tone.close) : undefined }}>{feedback && !stale ? feedback.feedback : ""}</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <button disabled={!ready || busy} onClick={() => { setStale(false); onSubmit(payload); }} className="mono min-h-11 border px-5 py-2 disabled:opacity-40" style={{ borderColor: accent, background: `${accent}2e`, color: "#fff" }}>{busy ? "…" : spec.submitLabel}</button>
          <button onClick={reset} disabled={busy} className="mono dim inline-flex min-h-11 items-center gap-1.5 px-3 hover:text-cyan"><RotateCcw size={14} aria-hidden /> Reset</button>
        </div>
      </div>
    </motion.div>
  );
}
