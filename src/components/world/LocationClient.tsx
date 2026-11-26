"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Compass, FileSearch, HelpCircle } from "lucide-react";
import type { ArtifactDetail, LocationPage } from "@/server/queries";
import { ANCHORS, sceneKindFor } from "@/lib/location-kinds";
import { worldVars } from "@/lib/realities";
import { api, ClientApiError } from "@/lib/client-api";
import { useApp } from "@/lib/store";
import { useUser } from "@/components/providers/Session";
import { useParallax } from "@/components/fx/useParallax";
import { LocationScene } from "@/components/scenes/LocationScene";
import { ArtifactGlyph } from "@/components/artifacts/ArtifactGlyph";
import { DiscoveryReveal, type RevealData } from "@/components/artifacts/DiscoveryReveal";
import { MagneticButton } from "@/components/fx/MagneticButton";
import { InteractiveScene } from "@/components/experience/InteractiveScene";
import { experienceFor } from "@/features/experience/catalog";

type ClueCard = { title: string; body: string; mysterySlug: string };

export function LocationClient({ data }: { data: LocationPage }) {
  const { world, location, artifacts, clues, neighbours } = data;
  const user = useUser();
  const router = useRouter();
  const { toast, guestVisit, guestFind, guestFound, openAuthPrompt } = useApp();
  const stage = useRef<HTMLDivElement>(null);
  useParallax(stage);
  const kind = sceneKindFor(location.slug, world.isSystem);
  const p = world.palette;
  const [ready, setReady] = useState(!world.isSystem); // hotspots wait for the visit to be recorded
  const [found, setFound] = useState<Set<string>>(() => new Set(artifacts.filter((a) => a.discovered).map((a) => a.slug)));
  const [gotClues, setGotClues] = useState<Set<string>>(() => new Set(clues.filter((c) => c.discovered).map((c) => c.slug)));
  const [reveal, setReveal] = useState<RevealData | null>(null);
  const [clueCard, setClueCard] = useState<ClueCard | null>(null);
  const exp = experienceFor(world.slug, location.slug, world.isSystem);
  const [panelOpen, setPanelOpen] = useState(!exp); // in playable scenes the plate starts collapsed so it never covers scene objects
  const grantedNew = useRef<Set<string>>(new Set());

  // record the visit (server) or remember it for this tab (guest)
  useEffect(() => {
    let live = true;
    if (!world.isSystem) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-time sync of client-only state (storage / pathname)
    if (!user) { guestVisit(`${world.slug}/${location.slug}`); setReady(true); return; }
    api<{ firstVisit: boolean; newAchievements: { name: string; description: string }[] }>(`/api/worlds/${world.slug}/locations/${location.slug}/visit`, { method: "POST", body: {} })
      .then((r) => { if (!live) return; setReady(true); if (r.firstVisit) toast({ kind: "info", title: "Location charted", body: location.name }); r.newAchievements.forEach((a) => toast({ kind: "achievement", title: a.name, body: a.description })); })
      .catch(() => { if (live) { setReady(true); toast({ kind: "error", title: "Couldn’t record your visit", body: "Your progress here may not be saved." }); } });
    return () => { live = false; };
  }, [user, world.slug, world.isSystem, location.slug, location.name, guestVisit, toast]);

  const items = useMemo(() => [
    ...artifacts.map((a) => ({ type: "artifact" as const, key: a.slug, a })),
    ...clues.map((c) => ({ type: "clue" as const, key: c.slug, c })),
  ], [artifacts, clues]);
  const anchors = ANCHORS[kind];

  const toReveal = (d: ArtifactDetail, isNew: boolean, saved: boolean): RevealData => ({
    slug: d.slug, designation: d.designation, name: d.name ?? "Unidentified", classification: d.classification, description: d.description ?? "", glyph: d.glyph, palette: p, isNew, saved,
  });

  const examineArtifact = async (slug: string) => {
    try {
      if (!user) {
        const d = await api<ArtifactDetail>(`/api/artifacts/${slug}?preview=1`);
        const isNew = !guestFound.includes(slug); guestFind(slug); setFound((s) => new Set(s).add(slug));
        setReveal(toReveal(d, isNew, false)); return;
      }
      let isNew = grantedNew.current.delete(slug);
      if (!found.has(slug)) {
        const r = await api<{ isNew: boolean; newAchievements: { name: string; description: string }[] }>(`/api/artifacts/${slug}/discover`, { method: "POST", body: {} });
        isNew = r.isNew; r.newAchievements.forEach((a) => toast({ kind: "achievement", title: a.name, body: a.description }));
        setFound((s) => new Set(s).add(slug));
      }
      const d = await api<ArtifactDetail>(`/api/artifacts/${slug}`);
      setReveal(toReveal(d, isNew, true)); router.refresh();
    } catch (e) { toast({ kind: "error", title: "Couldn’t examine that", body: e instanceof ClientApiError ? e.message : "Try again." }); }
  };

  const examineClue = async (slug: string, mysterySlug: string) => {
    if (!user) { openAuthPrompt("Evidence goes into your investigation, and investigations are saved to an account. Create one to start gathering clues."); return; }
    try {
      const r = await api<{ isNew: boolean; clue: { title: string; body: string } }>(`/api/clues/${slug}/discover`, { method: "POST", body: {} });
      setGotClues((s) => new Set(s).add(slug)); setClueCard({ title: r.clue.title, body: r.clue.body, mysterySlug });
      if (r.isNew) toast({ kind: "discovery", title: "Evidence added to your investigation", body: r.clue.title });
      router.refresh();
    } catch (e) { toast({ kind: "error", title: "Couldn’t read that", body: e instanceof ClientApiError ? e.message : "Try again." }); }
  };

  const onRewards = (r: { artifacts: { slug: string; isNew: boolean }[]; achievements: { name: string; description: string }[] }) => {
    r.achievements.forEach((a) => toast({ kind: "achievement", title: a.name, body: a.description }));
    for (const a of r.artifacts) { if (a.isNew) grantedNew.current.add(a.slug); setFound((f) => new Set(f).add(a.slug)); }
    router.refresh();
  };

  const foundHere = artifacts.filter((a) => found.has(a.slug) || guestFound.includes(a.slug)).length;

  return (
    <main ref={stage} className="fixed inset-0 overflow-hidden" style={worldVars(p)}>
      <LocationScene kind={kind} palette={p} atmosphere={world.atmosphere} seed={`${world.slug}-${location.slug}`} theme={world.theme} />

      {exp && (
        <InteractiveScene worldSlug={world.slug} locationSlug={location.slug} scene={exp.scene} accent={p.accent} ready={ready}
          spots={[anchors[0], anchors[1], anchors[2]]} onClaimArtifact={(slug) => void examineArtifact(slug)} onClaimClue={(slug, m) => void examineClue(slug, m)} onRewards={onRewards} />
      )}

      {/* hotspots (hidden / unplayable locations keep the original behaviour) */}
      {!exp && <div className="absolute inset-x-0 top-[calc(var(--nav-h)+8px)] bottom-[calc(var(--quickbar-h)+var(--sheet-h,46vh))] md:bottom-4 md:left-[38%]" style={{ ["--sheet-h" as string]: panelOpen ? "46vh" : "96px" }}>
        {items.map((it, i) => {
          const [x, y] = anchors[i % anchors.length];
          const isArt = it.type === "artifact";
          const done = isArt ? found.has(it.a.slug) || guestFound.includes(it.a.slug) : gotClues.has(it.c.slug);
          const label = isArt ? (done ? `Examine ${it.a.name ?? "artifact"}` : "Something glints here. Examine it.") : done ? `Re-read evidence: ${it.c.title}` : "Documents lie here. Read them.";
          return (
            <button
              key={it.key} disabled={!ready} aria-label={label} data-cursor="hover"
              onClick={() => (isArt ? examineArtifact(it.a.slug) : examineClue(it.c.slug, it.c.mysterySlug))}
              className="group absolute flex h-[68px] w-[68px] -translate-x-1/2 -translate-y-1/2 items-center justify-center disabled:opacity-40" style={{ left: `${x}%`, top: `${y}%`, transform: "translate3d(calc(-50% + var(--px, 0) * 16px), calc(-50% + var(--py, 0) * 6px), 0)" }}
            >
              {!done && <span aria-hidden className="absolute h-10 w-10 rounded-full border" style={{ borderColor: p.accent, animation: "pulse-ring 2.4s ease-out infinite" }} />}
              <span className="relative flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-125" style={{ background: "rgba(8,11,18,.72)", boxShadow: `inset 0 0 0 1.5px ${p.accent}, 0 0 22px ${p.accent}88` }}>
                {isArt ? (done ? <ArtifactGlyph kind={it.a.glyph} tone={p.primary} accent={p.accent} className="h-8 w-8" /> : <HelpCircle size={20} style={{ color: p.accent }} aria-hidden />) : <FileSearch size={19} style={{ color: p.accent }} aria-hidden />}
              </span>
              <span className="mono pointer-events-none absolute top-[calc(100%-6px)] whitespace-nowrap bg-void/80 px-2 py-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{isArt ? (done ? it.a.name : "Unidentified object") : done ? it.c.title : "Documents"}</span>
            </button>
          );
        })}
      </div>}

      {/* narrative panel */}
      <motion.section aria-label={`About ${location.name}`} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.9, delay: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
        className={exp
          ? "plate absolute bottom-[calc(var(--quickbar-h)+12px)] left-3 right-3 z-20 max-h-[44vh] overflow-y-auto p-4 scroll-thin md:bottom-auto md:left-3 md:right-auto md:top-[calc(var(--nav-h)+10px)] md:max-h-[55vh] md:w-[320px] md:p-5"
          : "plate absolute bottom-[calc(var(--quickbar-h)+12px)] left-3 right-3 max-h-[44vh] overflow-y-auto p-5 scroll-thin md:bottom-8 md:left-8 md:right-auto md:max-h-[72vh] md:w-[min(460px,40vw)] md:p-7"}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <Link href={world.isSystem ? `/atlas?r=${world.slug}` : `/worlds/${world.slug}`} className="mono inline-flex items-center gap-1.5 hover:text-cyan" style={{ color: p.accent }}><Compass size={13} aria-hidden /> {world.name}</Link>
            <h1 className={`display mt-1 leading-[0.92] ${exp ? "text-3xl" : "text-[clamp(2.2rem,4.2vw,3.4rem)]"}`}>{location.name}</h1>
            <div className="mono dim mt-2">{location.coordinates}</div>
          </div>
          <button className={`mono dim shrink-0 ${exp ? "" : "md:hidden"}`} onClick={() => setPanelOpen((o) => !o)} aria-expanded={panelOpen}>{panelOpen ? "Hide" : "Read"}</button>
        </div>
        {panelOpen && (
          <>
            <p className="prose-lore mt-4 text-[1.12rem]">{location.description}</p>
            {world.isSystem && (
              <div className="mt-5">
                <div className="mono dim mb-1.5">Exploration</div>
                <div className="flex gap-1.5" role="img" aria-label={`${foundHere} of ${artifacts.length} artifacts discovered here`}>
                  {artifacts.map((a) => <span key={a.slug} className="h-1.5 flex-1" style={{ background: found.has(a.slug) || guestFound.includes(a.slug) ? p.accent : "rgba(241,237,227,.2)" }} />)}
                </div>
                <div className="mono mt-1" style={{ color: p.accent }}>{foundHere} of {artifacts.length} discovered{clues.length ? ` · ${clues.filter((c) => gotClues.has(c.slug)).length}/${clues.length} documents read` : ""}</div>
                {!user && <p className="dim mt-2 text-sm">Exploring as a guest. <button className="text-cyan underline-offset-4 hover:underline" onClick={() => openAuthPrompt("")}>Create an account</button> to keep what you find.</p>}
              </div>
            )}
            {neighbours.length > 0 && (
              <nav aria-label="Other places in this world" className="mt-5 flex flex-wrap gap-x-4 gap-y-1">
                {neighbours.map((n) => <Link key={n.slug} href={`/worlds/${world.slug}/locations/${n.slug}`} className="mono dim hover:text-cyan">{n.name}</Link>)}
              </nav>
            )}
          </>
        )}
      </motion.section>

      <AnimatePresence>{reveal && <DiscoveryReveal key={reveal.slug} data={reveal} onClose={() => setReveal(null)} onSave={() => { setReveal(null); openAuthPrompt("Create an account to save this artifact to your collection and keep your discoveries."); }} />}</AnimatePresence>

      <AnimatePresence>
        {clueCard && (
          <motion.div role="dialog" aria-modal="true" aria-label={clueCard.title} className="fixed inset-0 z-[75] flex items-center justify-center p-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button aria-label="Close" onClick={() => setClueCard(null)} className="absolute inset-0 bg-void/80 backdrop-blur-sm" />
            <div className="plate relative w-full max-w-lg p-7">
              <div className="mono" style={{ color: p.accent }}>Evidence</div>
              <h2 className="display mt-1 text-4xl">{clueCard.title}</h2>
              <p className="prose-lore mt-3 text-[1.1rem]">{clueCard.body}</p>
              <div className="mt-6 flex flex-wrap gap-3"><MagneticButton href={`/mysteries/${clueCard.mysterySlug}`} tint={p.accent} small>Open investigation</MagneticButton><MagneticButton onClick={() => setClueCard(null)} variant="ghost" small>Keep exploring</MagneticButton></div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
