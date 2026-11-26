"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { X } from "lucide-react";
import type { WorldPalette } from "@/db/schema";
import { MagneticButton } from "@/components/fx/MagneticButton";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";
import { useQuality } from "@/components/performance-v2/useQuality";
import css from "@/styles/atlas-v2.module.css";
import { ArtifactGlyph } from "./ArtifactGlyph";

export type RevealData = {
  slug: string; designation: string; name: string; classification: string; description: string; glyph: string;
  palette: WorldPalette; isNew: boolean; saved: boolean;
};

const E = [0.2, 0.8, 0.2, 1] as const;

/**
 * The discovery sequence: the room dims, a shaft of light falls, the object's silhouette is scanned into colour,
 * and a CATALOGUED stamp lands. Only transform/opacity/clip-path animate (no blur filters, no full-screen backdrop blur
 * except on HIGH). Buttons are usable from the first moment; Escape, the Close button or a click outside all leave.
 */
export function DiscoveryReveal({ data, onClose, onSave }: { data: RevealData; onClose: () => void; onSave: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const { tier } = useQuality();
  const p = data.palette;
  const sparks = reduced || tier === "low" ? 0 : tier === "balanced" ? 8 : 14;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("[data-first]")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      if (e.key === "Tab" && ref.current) {
        const f = Array.from(ref.current.querySelectorAll<HTMLElement>("a[href],button:not([tabindex='-1'])")); const a = f[0], z = f[f.length - 1];
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    };
    document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("keydown", key, true); prev?.focus?.(); };
  }, [onClose]);

  const t = (s: number) => (reduced ? 0 : s);
  return (
    <motion.div ref={ref} role="dialog" aria-modal="true" aria-labelledby="reveal-title" aria-describedby="reveal-desc" className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto p-5"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0.01 : 0.3 }}>
      <button aria-label="Close discovery" tabIndex={-1} onClick={onClose} data-ctl className={`absolute inset-0 bg-void/90 ${tier === "high" ? "backdrop-blur-sm" : ""}`} />
      <button data-first aria-label="Close" onClick={onClose} className={`${css.ctl} fixed right-3 top-3 z-10`}><X size={18} aria-hidden /></button>

      {/* shaft of light + expanding sonar rings */}
      <motion.div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-[78vh] w-[min(90vw,620px)] -translate-x-1/2" style={{ background: `linear-gradient(180deg, ${p.accent}55, transparent 85%)`, clipPath: "polygon(38% 0, 62% 0, 100% 100%, 0 100%)", transformOrigin: "50% 0" }}
        initial={{ opacity: 0, scaleY: 0.2 }} animate={{ opacity: 1, scaleY: 1 }} transition={{ duration: t(0.8), ease: E }} />
      {sparks > 0 && [0, 1].map((i) => (
        <motion.div key={i} aria-hidden className="pointer-events-none absolute left-1/2 top-[40%] h-[60vmin] w-[60vmin] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ border: `1.5px solid ${p.accent}` }}
          initial={{ scale: 0.1, opacity: 0.9 }} animate={{ scale: 2.2, opacity: 0 }} transition={{ duration: 1.5, delay: 0.5 + i * 0.28, ease: "easeOut" }} />
      ))}
      {Array.from({ length: sparks }, (_, i) => {
        const a = (i / sparks) * Math.PI * 2, d = 120 + (i % 3) * 36;
        return <motion.span key={i} aria-hidden className="pointer-events-none absolute left-1/2 top-[40%] h-1.5 w-1.5 rounded-full" style={{ background: i % 2 ? p.accent : p.primary }}
          initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: [0, 1, 0] }} transition={{ duration: 1.1, delay: 0.85, ease: "easeOut" }} />;
      })}

      <div className="relative flex w-full max-w-xl flex-col items-center text-center">
        {/* silhouette first, then the true object is scanned in top-to-bottom */}
        <div className="relative h-[min(48vw,250px)] w-[min(48vw,250px)]">
          <motion.div className="absolute inset-0" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: t(0.15), duration: t(0.5), ease: E }}>
            <ArtifactGlyph kind={data.glyph} tone={p.primary} accent={p.accent} locked className="h-full w-full" />
          </motion.div>
          <motion.div className="absolute inset-0" initial={{ clipPath: "inset(0 0 100% 0)", scale: 0.92 }} animate={{ clipPath: "inset(0 0 0% 0)", scale: 1 }} transition={{ delay: t(0.5), duration: t(0.9), ease: E }}>
            <ArtifactGlyph kind={data.glyph} tone={p.primary} accent={p.accent} className="h-full w-full" />
          </motion.div>
          {!reduced && <motion.div aria-hidden className="absolute left-[-6%] right-[-6%] top-0 h-px" style={{ background: p.accent, boxShadow: `0 0 12px ${p.accent}` }} initial={{ y: 0, opacity: 0 }} animate={{ y: 250, opacity: [0, 1, 1, 0] }} transition={{ delay: 0.5, duration: 0.9, ease: E }} />}
        </div>

        <motion.div className="mt-4" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: t(0.85), duration: t(0.5), ease: E }}>
          <div className="relative inline-block">
            <div className="mono" style={{ color: p.accent }}>{data.isNew ? "New discovery" : "Examined"} · {data.designation}</div>
            <motion.div aria-hidden className="mono absolute -right-4 -top-6 rotate-[8deg] border-2 px-2 py-0.5 text-[0.62rem] sm:-right-24 sm:top-0" style={{ color: p.accent, borderColor: p.accent, background: `${p.bg}d9` }}
              initial={{ opacity: 0, scale: 1.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: t(1.25), duration: t(0.22), ease: "easeIn" }}>{data.isNew ? "CATALOGUED" : "ON FILE"}</motion.div>
          </div>
          <h2 id="reveal-title" className="display mt-1 text-[clamp(2.2rem,7vw,3.8rem)]">{data.name}</h2>
          <div className="mono dim mt-1">{data.classification}</div>
          <p id="reveal-desc" className="prose-lore mx-auto mt-4 text-[1.08rem]">{data.description}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {data.saved ? <MagneticButton href={`/artifacts/${data.slug}`} tint={p.accent} small>Examine closely</MagneticButton> : <MagneticButton onClick={onSave} tint={p.accent} small>Save to collection</MagneticButton>}
            <MagneticButton onClick={onClose} variant="ghost" small>Keep exploring</MagneticButton>
          </div>
          {!data.saved && <p className="dim mt-3 text-sm">Guest discoveries last only until you leave this tab. <Link href="/register" className="text-cyan underline-offset-4 hover:underline">Create an account</Link> to keep them.</p>}
        </motion.div>
      </div>
    </motion.div>
  );
}
