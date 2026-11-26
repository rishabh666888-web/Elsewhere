"use client";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Backpack, Lightbulb, ScrollText, Search, X } from "lucide-react";
import type { Affordance, InventoryItem, Note, PublicEvent, PublicState } from "@/features/experience/types";

/** Objective + progress + non-spoiler hint ladder. */
export function ExplorationHint({ state, accent, busy, onHint, onLook }: { state: PublicState; accent: string; busy: boolean; onHint: () => void; onLook: () => void }) {
  return (
    <section aria-label="Objective" className="plate pointer-events-auto absolute right-3 top-[calc(var(--nav-h)+10px)] z-20 w-[min(340px,calc(100vw-1.5rem))] p-4">
      <ProgressTracker state={state} accent={accent} />
      <p className="mt-2 text-[0.98rem] leading-snug" aria-live="polite"><span className="mono" style={{ color: accent }}>Objective · </span>{state.objective}</p>
      {state.hints.length > 0 && <ul className="dim mt-2 space-y-1 text-sm">{state.hints.map((h, i) => <li key={i}>↳ {h}</li>)}</ul>}
      <div className="mt-3 flex gap-2">
        <button onClick={onLook} className="mono inline-flex min-h-11 items-center gap-1.5 border border-ink/30 px-3 hover:text-cyan"><Search size={13} aria-hidden /> Look around</button>
        {state.hintsRemaining > 0 && !state.done && <button onClick={onHint} disabled={busy} className="mono inline-flex min-h-11 items-center gap-1.5 border border-ink/30 px-3 hover:text-cyan disabled:opacity-40"><Lightbulb size={13} aria-hidden /> Hint ({state.hintsRemaining})</button>}
      </div>
    </section>
  );
}

export function ProgressTracker({ state, accent }: { state: PublicState; accent: string }) {
  const steps = state.stageCount - 1; const at = Math.min(state.stageIndex, steps);
  return (
    <div role="img" aria-label={`Stage ${at + (state.done ? 0 : 1)} of ${steps}${state.done ? ", complete" : ""}`} className="flex items-center gap-1.5">
      <span className="mono dim mr-1">{state.title}</span>
      {Array.from({ length: steps }, (_, i) => <span key={i} className="h-1.5 flex-1" style={{ background: i < at || state.done ? accent : i === at ? `${accent}88` : "rgba(241,237,227,.2)" }} />)}
    </div>
  );
}

export type TrayEntry = { id: string; name: string; detail: string; kind: "item" | "note" };
export const trayEntries = (inv: InventoryItem[], notes: Note[]): TrayEntry[] => [
  ...inv.map((i) => ({ id: i.id, name: i.name, detail: i.detail, kind: "item" as const })),
  ...notes.map((n) => ({ id: `note-${n.id}`, name: n.title, detail: n.body, kind: "note" as const })),
];

export function InventoryTray({ entries, accent, onOpen }: { entries: TrayEntry[]; accent: string; onOpen: (e: TrayEntry) => void }) {
  if (!entries.length) return null;
  return (
    <nav aria-label="Inventory and notes" className="plate pointer-events-auto absolute bottom-[calc(var(--quickbar-h)+84px)] left-1/2 z-20 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-2 overflow-x-auto p-2 md:bottom-6">
      <Backpack size={16} aria-hidden className="dim ml-1 shrink-0" />
      {entries.map((e) => (
        <button key={e.id} onClick={() => onOpen(e)} aria-label={`${e.kind === "note" ? "Note" : "Item"}: ${e.name}. Open.`} className="mono flex min-h-11 shrink-0 items-center gap-1.5 border px-3" style={{ borderColor: `${accent}88` }}>
          {e.kind === "note" ? <ScrollText size={13} aria-hidden /> : <span aria-hidden style={{ color: accent }}>◆</span>}{e.name}
        </button>
      ))}
    </nav>
  );
}

/** Reads text the server released (an inspection, an item's detail, a note, a hint). */
export function InspectionView({ title, lines, accent, onClose, action }: { title?: string; lines: string[]; accent: string; onClose: () => void; action?: { label: string; run: () => void } }) {
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onClose]);
  return (
    <motion.div role="dialog" aria-modal="true" aria-label={title ?? "Inspection"} className="fixed inset-0 z-[72] flex items-end justify-center p-3 md:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-void/60" />
      <div className="plate relative w-full max-w-lg p-6">
        {title && <div className="mono" style={{ color: accent }}>{title}</div>}
        <div className="prose-lore mt-2 space-y-3 text-[1.08rem]">{lines.map((l, i) => <p key={i} className="whitespace-pre-line">{l}</p>)}</div>
        <div className="mt-5 flex gap-3">
          {action && <button onClick={() => { onClose(); action.run(); }} className="mono min-h-11 border px-4" style={{ borderColor: accent, background: `${accent}2e` }}>{action.label}</button>}
          <button autoFocus onClick={onClose} className="mono min-h-11 border border-ink/30 px-4">Continue</button>
        </div>
      </div>
    </motion.div>
  );
}

/** Short, skippable staged payoff. The world's end-state is already applied from server flags; skipping only dismisses captions. */
export function WorldEventSequence({ event, accent, reduced, onDone }: { event: PublicEvent; accent: string; reduced: boolean; onDone: () => void }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced || i >= event.lines.length) return;
    const t = setTimeout(() => setI((n) => n + 1), 4200); return () => clearTimeout(t);
  }, [i, reduced, event.lines.length]);
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === "Escape" && onDone(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onDone]);
  const shown = reduced ? event.lines : event.lines.slice(0, i + 1);
  const finished = reduced || i >= event.lines.length - 1;
  return (
    <motion.div role="dialog" aria-live="polite" aria-label={event.title ?? "Something changes"} className="pointer-events-auto fixed inset-x-0 bottom-0 z-[74] flex justify-center p-4 md:p-8" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
      <div className="plate w-full max-w-2xl p-6" style={{ boxShadow: `0 0 60px ${accent}40` }}>
        {event.title && <div className="mono" style={{ color: accent }}>{event.title}</div>}
        <div className="prose-lore mt-2 space-y-3 text-[1.12rem]">{shown.map((l, k) => <motion.p key={k} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2 }}>{l}</motion.p>)}</div>
        <div className="mt-4 flex gap-3">
          <button autoFocus onClick={onDone} className="mono min-h-11 border px-4" style={{ borderColor: accent, background: `${accent}2e` }}>{finished ? "Continue" : "Skip"}</button>
        </div>
      </div>
    </motion.div>
  );
}

/** Choose between several things to do with one object (also the keyboard / touch path to every action). */
export function ObjectMenu({ title, options, accent, onPick, onClose }: { title: string; options: Affordance[]; accent: string; onPick: (a: Affordance) => void; onClose: () => void }) {
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onClose]);
  return (
    <motion.div role="dialog" aria-label={title} className="plate pointer-events-auto absolute bottom-[calc(var(--quickbar-h)+84px)] left-1/2 z-30 max-h-[calc(100dvh-var(--nav-h)-var(--quickbar-h)-96px)] w-[min(360px,calc(100vw-1.5rem))] -translate-x-1/2 overflow-y-auto overscroll-contain p-4 md:bottom-24" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
      <div className="flex items-center justify-between"><span className="mono" style={{ color: accent }}>{title}</span><button aria-label="Close" onClick={onClose} className="dim"><X size={15} /></button></div>
      <ul className="mt-2 space-y-1.5">{options.map((o, i) => <li key={o.actionId}><button autoFocus={i === 0} onClick={() => onPick(o)} className="mono min-h-11 w-full border border-ink/25 px-3 py-2 text-left hover:border-cyan">{o.done ? "↻ " : ""}{o.label}</button></li>)}</ul>
    </motion.div>
  );
}
