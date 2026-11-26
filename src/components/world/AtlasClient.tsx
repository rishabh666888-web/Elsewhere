"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X, KeyRound, ArrowRight } from "lucide-react";
import type { WorldView } from "@/server/queries";
import { REALITY_META, worldVars, type Reality, isReality } from "@/lib/realities";
import { useApp } from "@/lib/store";
import { api, ClientApiError } from "@/lib/client-api";
import { useUser } from "@/components/providers/Session";
import { usePortal } from "@/components/providers/PortalTransition";
import { MagneticButton } from "@/components/fx/MagneticButton";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";
import { AtlasStage, type StageHandle } from "@/components/scenes/AtlasStage";
import { QualityControl } from "@/components/performance-v2/QualityControl";
import { useQuality } from "@/components/performance-v2/useQuality";
import css from "@/styles/atlas-v2.module.css";
import { LocationMarker } from "./LocationMarker";
import { RealitySwitcher } from "./RealitySwitcher";

const isDesktop = () => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;

export function AtlasClient({ worlds, initialReality }: { worlds: WorldView[]; initialReality?: string }) {
  const router = useRouter();
  const user = useUser();
  const { travel } = usePortal();
  const { reality, setReality, guestVisited, toast, openAuthPrompt } = useApp();
  const { tier, profile } = useQuality();
  const reduced = usePrefersReducedMotion();
  const stage = useRef<StageHandle>(null);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const timers = useRef<number[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [coords, setCoords] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [termOpen, setTermOpen] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [shifted, setShifted] = useState(false); // after the first shift, markers stagger in behind the iris

  useEffect(() => { if (initialReality && isReality(initialReality)) setReality(initialReality); }, [initialReality, setReality]);
  useEffect(() => () => { timers.current.forEach((t) => window.clearTimeout(t)); }, []);

  const world = useMemo(() => worlds.find((w) => w.slug === reality) ?? worlds[0], [worlds, reality]);
  const meta = REALITY_META[reality];
  const loc = world.locations.find((l) => l.slug === selected) ?? null;
  const seamUnlocked = worlds.some((w) => w.locations.some((l) => l.hidden));
  const isVisited = (l: { slug: string; visited: boolean }) => l.visited || guestVisited.includes(`${world.slug}/${l.slug}`);

  const switchTo = (r: Reality, o: { x: number; y: number }) => {
    if (r === reality) return;
    origin.current = o; setSelected(null); setShifted(true); setReality(r);
    stage.current?.reveal(50, 50);
  };
  const select = useCallback((slug: string) => {
    setSelected(slug);
    const l = world.locations.find((x) => x.slug === slug);
    if (!l) return;
    // keep the chosen place in the free part of the screen: left of the side panel on desktop, above the sheet on mobile
    const w = window.innerWidth, h = window.innerHeight;
    stage.current?.flyTo(l.x, l.y, 1.9, isDesktop() ? { offsetX: -Math.min(200, w * 0.15) } : { offsetY: -h * 0.12 });
  }, [world]);
  const enter = () => { if (loc) travel(`/worlds/${world.slug}/locations/${loc.slug}`, { tint: meta.palette.accent, label: loc.name }); };

  // Escape closes the coordinate field first, then the inspector (the stage handles Escape itself while a shift is running)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (termOpen) { setTermOpen(false); return; }
      if (selected) { setSelected(null); return; }
      stage.current?.skipShift();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, termOpen]);

  const submitCoords = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null);
    if (!user) { openAuthPrompt("Hidden places are revealed by coordinates and remembered on your account. Create one to start charting the unmapped."); return; }
    setBusy(true);
    try {
      const r = await api<{ isNew: boolean; worldSlug: string; locationSlug: string; name: string; newAchievements: { name: string; description: string }[] }>("/api/atlas/unlock", { body: { coordinates: coords } });
      toast({ kind: "discovery", title: r.isNew ? "A place appears on the map" : "Already charted", body: r.name });
      r.newAchievements.forEach((a) => toast({ kind: "achievement", title: a.name, body: a.description }));
      setCoords(""); setTermOpen(false); setReality(r.worldSlug as Reality); router.refresh();
      timers.current.push(window.setTimeout(() => setSelected(r.locationSlug), 1400));
    } catch (e2) { setErr(e2 instanceof ClientApiError ? e2.message : "Something went wrong."); }
    finally { setBusy(false); }
  };

  const pal = meta.palette;
  const blur = tier === "high";
  const markerDelay = shifted && !reduced ? `${(profile.shiftMs * 0.6) / 1000}s` : "0s";
  return (
    <main className="fixed inset-0" style={worldVars(pal)} aria-label="Atlas">
      <h1 className="sr-only">The Atlas of Meridian: {meta.name}</h1>
      <p role="status" aria-live="polite" className="sr-only">{announce}</p>
      <AtlasStage
        ref={stage} reality={reality} originRef={origin} unlockedSeam={seamUnlocked} className="absolute inset-0"
        onShiftEnd={(r) => setAnnounce(`${REALITY_META[r].name} reality. ${worlds.find((w) => w.slug === r)?.locations.length ?? 0} places on the map.`)}
        controlsExtra={
          <>
            <button type="button" data-ctl aria-label="Enter coordinates" aria-pressed={termOpen} aria-expanded={termOpen} onClick={() => setTermOpen((o) => !o)} className={`${css.ctl} md:hidden`}><KeyRound size={18} /></button>
            <QualityControl compact placement="left" />
          </>
        }
        overlay={
          <div key={world.slug} className={css.markersIn} style={{ ["--delay" as string]: markerDelay }}>
            {world.locations.map((l) => (
              <LocationMarker key={`${world.slug}-${l.slug}`} loc={l} palette={pal} visited={isVisited(l)} selected={selected === l.slug} dim={!!selected} onSelect={() => select(l.slug)} onFocusMarker={() => stage.current?.reveal(l.x, l.y)} />
            ))}
          </div>
        }
      />

      {/* observation-instrument frame: static, pointer-transparent, no per-frame cost */}
      <div aria-hidden className={css.frame} style={{ ["--fc" as string]: pal.accent }}>
        <span className={`${css.tick} ${css.tickL}`} /><span className={`${css.tick} ${css.tickB}`} />
        <i className={`${css.corner} ${css.cTL}`} /><i className={`${css.corner} ${css.cTR}`} /><i className={`${css.corner} ${css.cBL}`} /><i className={`${css.corner} ${css.cBR}`} />
        <span className={`${css.readout} mono`}>MERIDIAN · {meta.name} · SEAM BEARING 317° · 03:17</span>
      </div>

      {/* HUD title */}
      <div className={`pointer-events-none absolute left-[clamp(16px,3vw,40px)] top-[calc(var(--nav-h)+6px)] max-w-[min(520px,70vw)] ${termOpen || loc ? "max-md:hidden" : ""}`}>
        <AnimatePresence mode="wait">
          <motion.div key={reality} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.45, delay: reduced ? 0 : 0.2 }}>
            <div className="mono" style={{ color: pal.accent }}>World {meta.n} of 03</div>
            <div className="display text-[clamp(2.6rem,9vw,6.5rem)] leading-[0.85]" style={{ color: pal.ink, textShadow: "0 2px 30px rgba(0,0,0,.7)" }}>{meta.name}</div>
            <div className="display-i text-[clamp(1.05rem,2.4vw,1.7rem)]" style={{ color: pal.ink, textShadow: "0 2px 16px #000" }}>{world.tagline}</div>
            {world.mystery && (
              <div className="pointer-events-auto mt-3">
                <Link href={`/mysteries/${world.mystery.slug}`} className={`${css.panel} inline-flex items-center gap-3 px-4 py-2`} data-blur={blur} data-cursor="hover" style={{ ["--w-primary" as string]: pal.accent, background: "#101820", color: "#f6f3e9" }}>
                  <span className="text-sm">{world.mystery.title}</span>
                  <span className="mono" style={{ color: "#e5f4cd" }}>{world.mystery.solved ? "Solved" : `${world.mystery.cluesFound}/${world.mystery.cluesTotal} clues`}</span>
                </Link>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* hidden-coordinate terminal: always on desktop, a toggled row on mobile */}
      <form onSubmit={submitCoords} className={`${termOpen ? `${css.termIn} block` : "hidden md:block"} absolute left-3 right-14 top-[calc(var(--nav-h)+6px)] z-10 md:left-auto md:right-[clamp(16px,3vw,40px)] md:w-72`}>
        <label className={`${css.panel} flex items-center gap-2 px-3 py-1.5`} data-blur={blur}>
          <KeyRound size={16} className="dim shrink-0" aria-hidden />
          <span className="sr-only">Enter coordinates to reveal a hidden place</span>
          <input value={coords} onChange={(e) => setCoords(e.target.value)} placeholder="Enter coordinates…" aria-invalid={!!err} aria-describedby={err ? "coord-err" : undefined} className="mono w-full bg-transparent py-2 outline-none placeholder:text-ivory/35" maxLength={40} autoFocus={termOpen} />
          <button disabled={busy || coords.trim().length < 3} className="mono min-h-[44px] px-2 py-1 text-cyan disabled:opacity-30">{busy ? "…" : "Go"}</button>
        </label>
        {err && <p id="coord-err" role="alert" className="field-error mt-1 bg-void/80 px-2">{err}</p>}
      </form>

      {/* mobile: the map shows only part of the city at 360px, so every place is also reachable from this row */}
      {!loc && (
        <nav aria-label="Places on this map" className="absolute inset-x-0 bottom-[calc(var(--quickbar-h)+84px)] z-10 flex gap-2 overflow-x-auto px-3 pb-1 scroll-thin md:hidden">
          {world.locations.map((l) => (
            <button key={l.slug} type="button" data-ctl onClick={() => select(l.slug)} data-place={l.slug} className={`${css.panel} mono flex min-h-[44px] shrink-0 items-center gap-2 px-4`} data-blur={blur}>
              <span aria-hidden className={css.swatch} style={{ background: l.hidden ? "#9b8ad6" : pal.accent, opacity: isVisited(l) ? 1 : 0.55 }} />
              <span>{l.name}</span>
            </button>
          ))}
        </nav>
      )}

      {/* reality dial */}
      <div className="pointer-events-none absolute inset-x-3 bottom-[calc(var(--quickbar-h)+12px)] z-10 flex justify-center md:inset-x-0 md:bottom-6">
        <RealitySwitcher value={reality} onChange={switchTo} className="pointer-events-auto w-full max-w-md md:w-auto md:min-w-[480px]" />
      </div>

      {/* inspector: side panel on desktop, bottom sheet on mobile. The Enter button is pinned so it is never scrolled away. */}
      <AnimatePresence>
        {loc && (
          <motion.aside
            key={loc.slug} aria-label={`${loc.name} details`} data-blur={blur}
            className={`${css.panel} ${css.sheet} absolute bottom-[calc(var(--quickbar-h)+84px)] left-3 right-3 z-20 max-h-[44vh] md:bottom-auto md:left-auto md:right-6 md:top-[calc(var(--nav-h)+66px)] md:max-h-[calc(100dvh-var(--nav-h)-170px)] md:w-[380px]`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? { opacity: 0 } : { opacity: 0, y: 20 }} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <button aria-label="Close details" onClick={() => setSelected(null)} className="absolute right-1 top-1 z-10 flex h-11 w-11 items-center justify-center dim hover:text-ivory"><X size={18} /></button>
            <div className={`${css.sheetBody} scroll-thin px-5 pb-1 pt-5`}>
              <span className={css.chip} style={{ color: loc.hidden ? "#9b8ad6" : pal.accent }}>{loc.hidden ? "Hidden place" : isVisited(loc) ? "Visited" : "Unexplored"}</span>
              <div className="mono dim mt-2">{loc.coordinates}</div>
              <h2 className="display mt-1 pr-8 text-[clamp(1.9rem,6vw,2.4rem)] leading-[0.95]">{loc.name}</h2>
              <p className="mt-3 text-[0.95rem] leading-relaxed dim">{loc.description}</p>
              {loc.artifactTotal > 0 && (
                <div className="mt-4">
                  <div className="mono dim mb-1">Artifacts</div>
                  <div className="flex gap-1.5" role="img" aria-label={`${loc.artifactFound} of ${loc.artifactTotal} found`}>
                    {Array.from({ length: loc.artifactTotal }, (_, i) => <span key={i} className="h-1.5 flex-1" style={{ background: i < loc.artifactFound ? pal.accent : "rgba(241,237,227,.18)" }} />)}
                  </div>
                  <div className="mono mt-1" style={{ color: pal.accent }}>{loc.artifactFound} of {loc.artifactTotal} found</div>
                </div>
              )}
            </div>
            <div className={`${css.sheetFoot} px-5 pb-4`}>
              <MagneticButton onClick={enter} tint={pal.accent} small className="w-full justify-between"><span>Enter location</span><ArrowRight size={16} aria-hidden /></MagneticButton>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </main>
  );
}
