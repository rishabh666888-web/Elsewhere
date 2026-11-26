"use client";
import Link from "next/link";
import { useRef } from "react";
import { REALITIES, REALITY_META, worldVars, type Reality } from "@/lib/realities";
import { WorldScene } from "@/components/scenes/WorldScene";
import { usePortal } from "@/components/providers/PortalTransition";
import { usePrefersReducedMotion, useFinePointer } from "@/components/fx/useReducedMotion";
import { LazyMount, usePointerVars } from "./fx";
import { WORLD_COPY } from "./worldCopy";
import s from "./landing.module.css";

function WorldPlate({ r, active, slot }: { r: Reality; active: boolean; slot: "a" | "b" | "c" }) {
  const m = REALITY_META[r], c = WORLD_COPY[r], p = m.palette;
  const ref = useRef<HTMLAnchorElement>(null);
  const reduced = usePrefersReducedMotion();
  const fine = useFinePointer();
  const { travel } = usePortal();
  usePointerVars(ref, !reduced && fine); // light and depth follow the pointer on fine-pointer devices only
  return (
    <Link
      ref={ref} href={`/atlas?r=${r}`} data-cursor="hover" className={`${s.plate} ${s[`plate_${slot}`]}`} data-active={active} style={worldVars(p)}
      aria-label={`Enter ${m.name}: ${m.epithet}`}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; e.preventDefault(); travel(`/atlas?r=${r}`, { tint: p.accent, label: m.name }); }}
    >
      <LazyMount className={s.plateScene} rootMargin="600px">
        <WorldScene theme={c.theme} atmosphere={c.atmosphere} palette={p} seed={`tri-${r}`} detail="card" className="h-full w-full" />
      </LazyMount>
      <span aria-hidden className={s.plateLight} />
      <span aria-hidden className={s.plateShade} style={{ background: `linear-gradient(transparent 38%, ${p.bg} 96%)` }} />
      <span className={s.plateText}>
        <span className={s.plateMotif} style={{ color: p.accent }}>{c.motif}</span>
        <span className={s.plateName} style={{ color: p.ink }}>{m.name}</span>
        <span className={s.plateLine} style={{ color: p.ink }}>{c.line}</span>
        <span className={s.plateGo} style={{ color: p.accent }}>Enter {m.name}</span>
      </span>
    </Link>
  );
}

/** Beat 3. Three art-directed windows in an asymmetric composition; each is lit by the pointer and leads straight into its reality in the Atlas. */
export function WorldTriptych({ reality }: { reality: Reality }) {
  const slots = ["a", "b", "c"] as const;
  return (
    <section aria-labelledby="tri-h" className={s.sec}>
      <div className={s.secHead}>
        <h2 id="tri-h" className={s.h2}>Three worlds. One of them is yours first.</h2>
        <p className={s.secLede}>Each reality keeps what the others lost. Pick a window and step through.</p>
      </div>
      <div className={s.tri}>{REALITIES.map((r, i) => <WorldPlate key={r} r={r} slot={slots[i]} active={r === reality} />)}</div>
    </section>
  );
}
