"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, Link2, LayoutGrid, Lock, Unlink, X } from "lucide-react";
import type { ArtifactSummary, MysteryState } from "@/server/queries";
import { worldVars } from "@/lib/realities";
import { api, ClientApiError } from "@/lib/client-api";
import { useAnnounceAchievements, useApp } from "@/lib/store";
import { MagneticButton } from "@/components/fx/MagneticButton";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";
import { useQuality } from "@/components/performance-v2/useQuality";
import { ArtifactGlyph } from "@/components/artifacts/ArtifactGlyph";
import css from "@/styles/atlas-v2.module.css";

type Pos = { x: number; y: number };
const defaultPos = (i: number, n: number): Pos => {
  const cols = Math.min(3, n), row = Math.floor(i / cols), col = i % cols;
  return { x: 6 + col * (88 / cols) + (row % 2) * 3, y: 6 + row * 42 + (col % 2) * 5 };
};
const clampPct = (v: number, max: number) => Math.max(0, Math.min(max, v));
const storeKey = (slug: string) => `elsewhere:board-v2:${slug}`;

/**
 * Investigation board. Cards can be dragged (mouse/touch/pen), moved with the arrow keys, or — on touch — selected
 * and then placed with a tap on the board. Positions are written straight to the DOM while dragging (no per-move React
 * renders) and remembered per case. The only "relationship" drawn is the pair the player links as their own theory;
 * solving still goes exclusively through the existing /solve endpoint — nothing here knows or reveals an answer.
 */
export function EvidenceBoard({ state, signedIn }: { state: MysteryState; signedIn: boolean }) {
  const { summary, clues, world, answerOptions } = state;
  const p = world.palette;
  const router = useRouter();
  const { openAuthPrompt } = useApp();
  const announce = useAnnounceAchievements();
  const reduced = usePrefersReducedMotion();
  const { tier } = useQuality();
  const boardRef = useRef<HTMLDivElement>(null);
  const lineA = useRef<SVGLineElement>(null);
  const lineB = useRef<SVGLineElement>(null);
  const cardEls = useRef(new Map<string, HTMLElement>());
  const posRef = useRef<Record<string, Pos>>(Object.fromEntries(clues.map((c, i) => [c.id, defaultPos(i, clues.length)])));
  const [pos, setPos] = useState<Record<string, Pos>>(() => Object.fromEntries(clues.map((c, i) => [c.id, defaultPos(i, clues.length)])));
  const [link, setLink] = useState<string[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [live, setLive] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "wrong"; text: string } | null>(null);
  const [finale, setFinale] = useState<{ ending: string; reward: ArtifactSummary | null } | null>(null);
  const drag = useRef<{ id: string; dx: number; dy: number; sx: number; sy: number; moved: boolean; bw: number; bh: number; cw: number; ch: number } | null>(null);
  const justDragged = useRef(false);

  const discovered = clues.filter((c) => c.discovered);
  const allFound = discovered.length === clues.length;
  const titleOf = useMemo(() => new Map(clues.map((c) => [c.id, c.discovered ? c.title : ""])), [clues]);

  // restore a remembered layout (after hydration, so server and client markup match)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storeKey(summary.slug));
      if (!raw) return;
      const saved = JSON.parse(raw) as Record<string, Pos>;
      const merged = { ...posRef.current };
      for (const c of clues) if (saved[c.id] && Number.isFinite(saved[c.id].x) && Number.isFinite(saved[c.id].y)) merged[c.id] = { x: clampPct(saved[c.id].x, 80), y: clampPct(saved[c.id].y, 85) };
      posRef.current = merged; setPos(merged);
    } catch { /* storage unavailable: default layout */ }
  }, [summary.slug, clues]);
  const persist = useCallback(() => { try { localStorage.setItem(storeKey(summary.slug), JSON.stringify(posRef.current)); } catch { /* ignore */ } }, [summary.slug]);

  /** Draw the theory string between the pins of the two linked cards. */
  const drawLine = useCallback(() => {
    const b = boardRef.current;
    const els = [lineA.current, lineB.current];
    if (!b || link.length !== 2) { els.forEach((l) => l?.setAttribute("visibility", "hidden")); return; }
    const pt = (id: string) => {
      const el = cardEls.current.get(id), q = posRef.current[id];
      return el && q ? { x: (q.x / 100) * b.clientWidth + el.offsetWidth / 2, y: (q.y / 100) * b.clientHeight + 2 } : null;
    };
    const a = pt(link[0]), c = pt(link[1]);
    els.forEach((l) => {
      if (!l || !a || !c) { l?.setAttribute("visibility", "hidden"); return; }
      l.setAttribute("x1", String(a.x)); l.setAttribute("y1", String(a.y)); l.setAttribute("x2", String(c.x)); l.setAttribute("y2", String(c.y)); l.setAttribute("visibility", "visible");
    });
  }, [link]);
  useLayoutEffect(() => { drawLine(); }, [drawLine, pos]);
  useEffect(() => {
    const b = boardRef.current; if (!b) return;
    const ro = new ResizeObserver(drawLine); ro.observe(b);
    return () => ro.disconnect();
  }, [drawLine]);

  const moveTo = useCallback((id: string, x: number, y: number, commit: boolean) => {
    const el = cardEls.current.get(id), b = boardRef.current; if (!el || !b) return;
    const maxX = 100 - (el.offsetWidth / b.clientWidth) * 100, maxY = 100 - (el.offsetHeight / b.clientHeight) * 100;
    const np = { x: clampPct(x, Math.max(0, maxX)), y: clampPct(y, Math.max(0, maxY)) };
    posRef.current = { ...posRef.current, [id]: np };
    el.style.left = `${np.x}%`; el.style.top = `${np.y}%`;
    drawLine();
    if (commit) { setPos(posRef.current); persist(); }
  }, [drawLine, persist]);

  const toggleLink = (id: string) => {
    setMsg(null);
    setLink((l) => {
      const n = l.includes(id) ? l.filter((x) => x !== id) : l.length >= 2 ? [l[1], id] : [...l, id];
      setLive(n.length === 2 ? `Linked ${titleOf.get(n[0])} and ${titleOf.get(n[1])}.` : `${n.length} of 2 pieces linked.`);
      return n;
    });
  };

  const onDown = (e: React.PointerEvent, id: string) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const b = boardRef.current, el = cardEls.current.get(id); if (!b || !el) return;
    const r = b.getBoundingClientRect(), cur = posRef.current[id];
    drag.current = { id, sx: e.clientX, sy: e.clientY, dx: e.clientX - (r.left + (cur.x / 100) * r.width), dy: e.clientY - (r.top + (cur.y / 100) * r.height), moved: false, bw: r.width, bh: r.height, cw: el.offsetWidth, ch: el.offsetHeight };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current, b = boardRef.current; if (!d || !b) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
      d.moved = true; justDragged.current = true;
      const el = cardEls.current.get(d.id); el?.setAttribute("data-dragging", "true"); el?.setPointerCapture(e.pointerId);
    }
    const r = b.getBoundingClientRect();
    moveTo(d.id, ((e.clientX - d.dx - r.left) / d.bw) * 100, ((e.clientY - d.dy - r.top) / d.bh) * 100, false);
  };
  const onUp = () => {
    const d = drag.current; drag.current = null;
    if (d?.moved) {
      cardEls.current.get(d.id)?.removeAttribute("data-dragging");
      setPos(posRef.current); persist(); setLive(`${titleOf.get(d.id) || "Card"} moved.`);
      window.setTimeout(() => { justDragged.current = false; }, 0);
    }
  };
  const onCardKey = (e: React.KeyboardEvent, id: string) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel((s) => (s === id ? null : id)); return; }
    const big = e.shiftKey ? 3 : 1;
    const d: Record<string, [number, number]> = { ArrowLeft: [-2 * big, 0], ArrowRight: [2 * big, 0], ArrowUp: [0, -3 * big], ArrowDown: [0, 3 * big] };
    const v = d[e.key]; if (!v) return;
    e.preventDefault();
    const q = posRef.current[id]; moveTo(id, q.x + v[0], q.y + v[1], true);
  };
  const onBoardClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("[data-card]") || !sel) return;
    const b = boardRef.current, el = cardEls.current.get(sel); if (!b || !el) return;
    const r = b.getBoundingClientRect();
    moveTo(sel, ((e.clientX - r.left - el.offsetWidth / 2) / r.width) * 100, ((e.clientY - r.top - 24) / r.height) * 100, true);
    setLive(`${titleOf.get(sel) || "Card"} placed.`);
  };
  const tidy = () => {
    const next = Object.fromEntries(clues.map((c, i) => [c.id, defaultPos(i, clues.length)]));
    posRef.current = next; setPos(next); persist(); setLive("Cards tidied.");
    cardEls.current.forEach((el, id) => { el.style.left = `${next[id].x}%`; el.style.top = `${next[id].y}%`; });
  };

  const present = async () => {
    if (!signedIn) { openAuthPrompt("Theories are verified against your investigation. Create an account to present one."); return; }
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ correct: boolean; ending?: string; reward?: ArtifactSummary | null; newAchievements?: { name: string; description: string }[] }>(
        `/api/mysteries/${summary.slug}/solve`, { body: { answer, linkA: link[0], linkB: link[1] } });
      if (r.correct) { announce(r.newAchievements); setFinale({ ending: r.ending ?? "", reward: r.reward ?? null }); router.refresh(); }
      else setMsg({ kind: "wrong", text: "The evidence does not hold together. Reconsider which pieces belong, and what they imply." });
    } catch (e) { setMsg({ kind: "error", text: e instanceof ClientApiError ? e.message : "Something went wrong." }); }
    finally { setBusy(false); }
  };

  const ready = link.length === 2 && !!answer;
  const solved = summary.solved;
  const selClue = sel ? clues.find((c) => c.id === sel) : null;
  const blur = tier === "high";
  const steps = [
    { label: "Gather evidence", done: allFound, note: `${discovered.length}/${clues.length}` },
    { label: "Link two pieces", done: link.length === 2, note: `${link.length}/2` },
    { label: "Choose what they prove", done: !!answer, note: answer ? "chosen" : "open" },
  ];

  useEffect(() => {
    if (!finale) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setFinale(null); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [finale]);

  return (
    <main id="main" className="page" style={worldVars(p)}>
      <p role="status" aria-live="polite" className={css.sr}>{live}</p>
      <Link href="/mysteries" className="mono dim mb-6 inline-flex min-h-[44px] items-center gap-2 hover:text-ivory" data-cursor="hover"><ArrowLeft size={14} aria-hidden /> Archive</Link>
      <header className="max-w-3xl">
        <div className="mono" style={{ color: p.accent }}>{world.name} · {solved ? "Solved" : "Open case"}</div>
        <h1 className="display text-[clamp(2.4rem,7vw,5rem)] break-words">{summary.title}</h1>
        <p className="prose-lore mt-4 dim">{state.intro}</p>
      </header>

      {!signedIn && <p className={`${css.panel} mt-6 px-4 py-3 text-sm dim`}>Evidence is collected on your account. <Link href={`/register?next=/mysteries/${summary.slug}`} className="text-cyan underline">Create one</Link> to begin the investigation.</p>}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="mono dim">Evidence · {discovered.length}/{clues.length}</div>
        <button type="button" onClick={tidy} className={`${css.ctl} hidden !w-auto gap-2 px-3 md:flex`}><LayoutGrid size={15} aria-hidden /><span className="mono">Tidy board</span></button>
      </div>

      {/* board (md and up). Drag a card, use the arrow keys, or select it and tap an empty spot to place it. */}
      <div
        ref={boardRef} aria-label="Evidence board" role="group" onClick={onBoardClick} onKeyDown={(e) => { if (e.key === "Escape") setSel(null); }}
        className={`${css.panel} ${css.board} relative mt-3 hidden h-[clamp(520px,72vh,700px)] overflow-hidden md:block`} data-blur={blur}
        style={{ background: `radial-gradient(circle at 30% 20%, ${p.surface}, ${p.bg})`, cursor: sel ? "crosshair" : undefined }}
      >
        <div aria-hidden className="absolute inset-0 opacity-25" style={{ backgroundImage: `radial-gradient(${p.primary}55 1px, transparent 1px)`, backgroundSize: "28px 28px" }} />
        <svg aria-hidden className="pointer-events-none absolute inset-0 z-[1] h-full w-full">
          <g key={link.join("|")}>
            <line ref={lineA} visibility="hidden" stroke={p.accent} strokeOpacity=".28" strokeWidth="9" strokeLinecap="round" />
            <line ref={lineB} visibility="hidden" stroke={p.accent} strokeWidth="2.5" strokeLinecap="round" pathLength={1} className={reduced ? undefined : `${css.string} ${css.strand}`} />
          </g>
        </svg>
        {clues.map((c, i) => {
          const at = pos[c.id], picked = link.includes(c.id), isSel = sel === c.id;
          return (
            <div
              key={c.id} data-card ref={(el) => { if (el) cardEls.current.set(c.id, el); else cardEls.current.delete(c.id); }}
              onPointerDown={(e) => onDown(e, c.id)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
              onClick={() => { if (justDragged.current) return; setSel((s) => (s === c.id ? null : c.id)); }}
              onKeyDown={(e) => onCardKey(e, c.id)} tabIndex={0} role="group" aria-current={isSel || undefined}
              aria-label={c.discovered ? `Evidence: ${c.title}. Arrow keys move the card, Enter selects it.` : "Undiscovered evidence"}
              className={`${css.card} p-4 pt-5`}
              style={{
                left: `${at.x}%`, top: `${at.y}%`, zIndex: isSel ? 20 : picked ? 10 : 2, cursor: "grab",
                animation: reduced ? undefined : `cardIn .5s cubic-bezier(.2,.8,.2,1) ${Math.min(i * 0.06, 0.4)}s both`,
                background: c.discovered ? `linear-gradient(160deg, ${p.surface}, ${p.bg})` : "rgba(8,11,18,.62)",
                boxShadow: picked ? `0 0 0 2px ${p.accent}, 0 0 22px ${p.accent}55` : isSel ? `0 0 0 2px #fff` : `inset 0 0 0 1px ${c.discovered ? p.primary + "88" : "rgba(241,237,227,.14)"}`,
                transform: isSel ? "rotate(0deg) scale(1.03)" : `rotate(${(c.sortOrder % 3) - 1}deg)`,
              }}
            >
              <span aria-hidden className={css.pin} style={{ ["--w-accent" as string]: c.discovered ? p.accent : "#555" }} />
              {c.discovered ? (
                <>
                  <div className="mono" style={{ color: p.accent }}>{c.source ?? "Evidence"}</div>
                  <div className="display mt-1 text-[1.3rem] leading-tight">{c.title}</div>
                  <p className={`mt-2 text-[0.84rem] leading-snug text-ivory/75 ${isSel ? "" : "line-clamp-3"}`}>{c.body}</p>
                  <button onClick={(e) => { e.stopPropagation(); toggleLink(c.id); }} onPointerDown={(e) => e.stopPropagation()} aria-pressed={picked} className="mono mt-3 inline-flex min-h-[44px] items-center gap-1.5 px-3" style={{ color: picked ? p.bg : p.accent, background: picked ? p.accent : "transparent", boxShadow: `inset 0 0 0 1px ${p.accent}` }}>
                    {picked ? <Unlink size={12} aria-hidden /> : <Link2 size={12} aria-hidden />}{picked ? "Linked" : "Link"}
                  </button>
                </>
              ) : (
                <div className="flex items-start gap-2 text-ivory/70"><Lock size={16} className="mt-0.5 shrink-0" aria-hidden /><span className="text-[0.85rem]">{c.hint}</span></div>
              )}
            </div>
          );
        })}
        {selClue && (
          <div className="mono pointer-events-none absolute bottom-3 left-1/2 z-30 -translate-x-1/2 bg-void/90 px-3 py-1.5 text-center" style={{ color: p.accent }}>
            {selClue.discovered ? `“${selClue.title}” selected` : "Locked evidence selected"} · tap an empty spot to move it · Esc to deselect
          </div>
        )}
      </div>
      <style>{`@keyframes cardIn { from { opacity: 0; translate: 0 14px; } to { opacity: 1; translate: 0 0; } } @media (prefers-reduced-motion: reduce) { [data-card] { animation: none !important; } }`}</style>

      {/* list (below md): same evidence, same linking */}
      <ul className="mt-3 space-y-3 md:hidden">
        {clues.map((c) => {
          const picked = link.includes(c.id);
          return (
            <li key={c.id} className={`${css.panel} p-4`} style={picked ? { boxShadow: `inset 0 0 0 2px ${p.accent}` } : undefined}>
              {c.discovered ? (
                <>
                  <div className="mono" style={{ color: p.accent }}>{c.source ?? "Evidence"}</div>
                  <div className="display text-[1.4rem] leading-tight">{c.title}</div>
                  <p className="mt-1 text-sm text-ivory/75">{c.body}</p>
                  <button onClick={() => toggleLink(c.id)} aria-pressed={picked} className="mono mt-3 inline-flex min-h-11 items-center gap-2 px-4" style={{ color: picked ? p.bg : p.accent, background: picked ? p.accent : "transparent", boxShadow: `inset 0 0 0 1px ${p.accent}` }}>
                    {picked ? <Unlink size={14} aria-hidden /> : <Link2 size={14} aria-hidden />}{picked ? "Linked" : "Link"}
                  </button>
                </>
              ) : <div className="flex gap-2 text-ivory/70"><Lock size={16} className="mt-0.5 shrink-0" aria-hidden /><span className="text-sm">{c.hint}</span></div>}
            </li>
          );
        })}
      </ul>

      {/* theory */}
      {!solved && (
        <section aria-labelledby="theory-h" className={`${css.panel} mt-8 max-w-3xl p-5 sm:p-6`} data-blur={blur}>
          <h2 id="theory-h" className="display text-[2rem]">Present a theory</h2>
          <ol className="mt-4 grid gap-2 sm:grid-cols-3" aria-label="Progress">
            {steps.map((s, i) => (
              <li key={s.label} className="flex items-center gap-2 px-3 py-2 text-sm" style={{ boxShadow: `inset 0 0 0 1px ${s.done ? p.accent : "rgba(241,237,227,.16)"}`, color: s.done ? p.accent : undefined }}>
                <span aria-hidden className="mono flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[0.62rem]" style={{ background: s.done ? p.accent : "transparent", color: s.done ? p.bg : undefined, boxShadow: s.done ? undefined : "inset 0 0 0 1px currentColor" }}>{s.done ? <Check size={12} /> : i + 1}</span>
                <span><span className="sr-only">{s.done ? "Done: " : "To do: "}</span>{s.label} <span className="mono opacity-60">{s.note}</span></span>
              </li>
            ))}
          </ol>
          <div className="mono mt-4" style={{ color: p.accent }} aria-live="polite">
            {link.length === 2 ? `Linked: ${titleOf.get(link[0])} ⟷ ${titleOf.get(link[1])}` : `${link.length}/2 pieces linked`}
          </div>
          <fieldset className="mt-5" disabled={!allFound}>
            <legend className="display-i mb-2 text-[1.3rem]">{summary.question}</legend>
            <div className="space-y-2">
              {answerOptions.map((o) => (
                <label key={o.key} className="flex min-h-[48px] cursor-pointer items-start gap-3 p-3 hover:bg-ivory/5" style={{ boxShadow: answer === o.key ? `inset 0 0 0 1px ${p.accent}` : "inset 0 0 0 1px rgba(241,237,227,.12)" }}>
                  <input type="radio" name="answer" value={o.key} checked={answer === o.key} onChange={() => { setAnswer(o.key); setMsg(null); }} className="mt-1.5 accent-[var(--w-accent)]" />
                  <span>{o.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {!allFound && <p className="mono mt-4 text-gold">Gather all evidence in the world before presenting a theory.</p>}
          {msg && <p role="alert" className={`mt-4 text-sm ${msg.kind === "wrong" ? "text-gold" : "field-error"}`}>{msg.text}</p>}
          <div className="mt-6"><MagneticButton onClick={present} disabled={busy || !ready || (!allFound && signedIn)} tint={p.accent}>{busy ? "Verifying…" : "Present theory"}</MagneticButton></div>
          {summary.attempts > 0 && <div className="mono dim mt-3">Attempts: {summary.attempts}</div>}
        </section>
      )}

      {solved && (
        <section className={`${css.panel} mt-8 max-w-3xl p-6`}>
          <div className="mono" style={{ color: p.accent }}>Case closed</div>
          <p className="prose-lore mt-3">{state.ending}</p>
          {state.reward && state.reward.discovered && <Link href={`/artifacts/${state.reward.slug}`} className="btn btn-sm mt-6" data-cursor="hover">View reward artifact</Link>}
        </section>
      )}

      <AnimatePresence>
        {finale && (
          <motion.div role="dialog" aria-modal="true" aria-labelledby="fin-t" className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button aria-label="Close" tabIndex={-1} onClick={() => setFinale(null)} className={`absolute inset-0 bg-void/92 ${blur ? "backdrop-blur-sm" : ""}`} />
            <button aria-label="Close" onClick={() => setFinale(null)} className={`${css.ctl} fixed right-3 top-3 z-10`}><X size={18} aria-hidden /></button>
            <motion.div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[90vmax] w-[90vmax] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(circle, ${p.accent}44, transparent 40%)` }} initial={{ scale: reduced ? 1 : 0.1, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: reduced ? 0.01 : 1.1, ease: [0.2, 0.8, 0.2, 1] }} />
            <div className="relative max-w-xl text-center">
              <motion.div className="mono" style={{ color: p.accent }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 0.3 }}>Mystery solved</motion.div>
              <motion.h2 id="fin-t" className="display mt-2 text-[clamp(2.2rem,7vw,4.4rem)]" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduced ? 0 : 0.5, duration: reduced ? 0.01 : 0.8 }}>{summary.title}</motion.h2>
              <motion.p className="prose-lore mx-auto mt-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 1, duration: reduced ? 0.01 : 0.9 }}>{finale.ending}</motion.p>
              {finale.reward && finale.reward.discovered && (
                <motion.div className="mt-8 flex flex-col items-center" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: reduced ? 0 : 1.6, duration: reduced ? 0.01 : 0.7 }}>
                  <ArtifactGlyph kind={finale.reward.glyph} tone={p.primary} accent={p.accent} className="h-36 w-36" />
                  <div className="mono mt-2" style={{ color: p.accent }}>Reward · {finale.reward.designation}</div>
                  <div className="display text-[1.8rem]">{finale.reward.name}</div>
                </motion.div>
              )}
              <motion.div className="mt-8 flex flex-wrap justify-center gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 1.9 }}>
                {finale.reward && <MagneticButton href={`/artifacts/${finale.reward.slug}`} tint={p.accent}>Examine reward</MagneticButton>}
                <MagneticButton variant="ghost" onClick={() => setFinale(null)}>Close</MagneticButton>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
