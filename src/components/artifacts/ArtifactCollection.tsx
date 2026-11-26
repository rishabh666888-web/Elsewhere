"use client";
import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import type { ArtifactSummary } from "@/server/queries";
import { REALITY_META, worldVars, type Reality } from "@/lib/realities";
import { useApp } from "@/lib/store";
import css from "@/styles/atlas-v2.module.css";
import { ArtifactGlyph } from "./ArtifactGlyph";

const FILTERS = ["all", "nocturne", "verdant", "abyss"] as const;

export function ArtifactCollection({ list, signedIn }: { list: ArtifactSummary[]; signedIn: boolean }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const { guestFound } = useApp();
  const isFound = (a: ArtifactSummary) => a.discovered || guestFound.includes(a.slug);
  const shown = list.filter((a) => filter === "all" || a.worldSlug === filter);
  const total = list.length;
  const found = list.filter(isFound).length;

  return (
    <main id="main" className="page">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="mono dim">Cabinet of Objects</div>
          <h1 className="display text-[clamp(2.8rem,8vw,6rem)]">Artifact Collection</h1>
          <p className="dim mt-3 max-w-xl">Objects recovered from the three realities. Each is catalogued only once you have held it.</p>
        </div>
        <div className="text-right">
          <div className="display text-[3rem]" aria-label={`${found} of ${total} recovered`}>{found}<span className="dim text-[1.6rem]"> / {total}</span></div>
          <div className="mono dim">Recovered</div>
        </div>
      </header>

      {!signedIn && (
        <p className={`${css.panel} mb-6 px-4 py-3 text-sm dim`}>You are exploring as a guest. Objects found this session appear here; <Link href="/register?next=/artifacts" className="text-cyan underline">create an account</Link> to keep them.</p>
      )}

      <div role="tablist" aria-label="Filter by world" className="mb-8 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} data-cursor="hover"
            className={`mono px-4 py-2 uppercase tracking-widest ${filter === f ? "bg-ivory text-void" : "dim shadow-[inset_0_0_0_1px_rgba(241,237,227,.25)] hover:text-ivory"}`}>
            {f === "all" ? "All worlds" : REALITY_META[f as Reality].name}<span className="ml-2 opacity-60">{list.filter((a) => (f === "all" || a.worldSlug === f) && isFound(a)).length}/{list.filter((a) => f === "all" || a.worldSlug === f).length}</span>
          </button>
        ))}
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {shown.map((a, i) => {
          const got = isFound(a);
          const pal = REALITY_META[a.worldSlug as Reality]?.palette ?? REALITY_META.nocturne.palette;
          return (
            <motion.li key={a.slug} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.03, 0.4) }}>
              <Link href={`/artifacts/${a.slug}`} data-cursor="hover" style={worldVars(pal)}
                aria-label={got ? `${a.name ?? a.designation}, ${a.designation}` : `Unrecovered object ${a.designation}`}
                className={`${css.panel} group block p-4 transition-transform hover:-translate-y-1`}>
                <div className="aspect-square">
                  <ArtifactGlyph kind={a.glyph} tone={pal.primary} accent={pal.accent} locked={!got} className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
                </div>
                <div className="mono mt-3" style={{ color: got ? pal.accent : undefined }}>{a.designation}</div>
                <div className="display mt-1 text-[1.35rem] leading-tight">{got ? a.name : "Unrecovered"}</div>
                <div className="mono dim mt-1">{got ? a.classification : REALITY_META[a.worldSlug as Reality]?.name ?? ""}</div>
                {a.isReward && <div className="mono mt-2 text-gold">Reward</div>}
              </Link>
            </motion.li>
          );
        })}
      </ul>
    </main>
  );
}
