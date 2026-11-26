"use client";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { AnimatePresence } from "motion/react";
import { useApp } from "@/lib/store";
import { ClientApiError } from "@/lib/client-api";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";
import { useExperience } from "@/features/experience/useExperience";
import type { SceneId } from "@/features/experience/catalog";
import type { ActionResponse, Affordance, PublicEvent, PuzzleFeedback } from "@/features/experience/types";
import { OBJECT_CSS, SceneObject, type ObjectProps, type SceneProps } from "./SceneObject";
import { ExplorationHint, InspectionView, InventoryTray, ObjectMenu, WorldEventSequence, trayEntries, type TrayEntry } from "./Hud";
import { PuzzlePanel } from "./PuzzlePanel";
import { useSceneSound } from "./useSceneSound";
import { NocturneStation } from "./scenes/NocturneStation";
import { VerdantGreenhouse } from "./scenes/VerdantGreenhouse";
import { AbyssChamber } from "./scenes/AbyssChamber";
import { useQuality } from "@/components/performance-v2";
import { MiniScene } from "./scenes/MiniScene";

type Reading = { title?: string; lines: string[]; action?: { label: string; run: () => void } };

/** ≥1024px: fit the whole scene beneath the HUD cards (no object hides under them); smaller screens keep the cropped full-bleed scene. */
const WIDE = "(min-width: 1024px)";
const FEATHER = "radial-gradient(ellipse 100% 100% at 50% 52%, #000 72%, transparent 100%)";
const subscribeWide = (cb: () => void) => { const m = window.matchMedia(WIDE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
const useWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => false);

export function InteractiveScene({ worldSlug, locationSlug, scene, accent, ready, spots, onClaimArtifact, onClaimClue, onRewards }: {
  worldSlug: string; locationSlug: string; scene: SceneId; accent: string; ready: boolean;
  spots: [[number, number], [number, number], [number, number]];
  onClaimArtifact: (slug: string) => void; onClaimClue: (slug: string, mysterySlug: string) => void; onRewards: (r: NonNullable<ActionResponse["rewards"]>) => void;
}) {
  const wide = useWide();
  const { state, status, persistence, busy, error, act, reload } = useExperience(worldSlug, locationSlug, ready);
  const { toast, openAuthPrompt } = useApp();
  const prefersReducedMotion = usePrefersReducedMotion();
  const { tier } = useQuality();
  const reduced = prefersReducedMotion || tier === "low";
  const cue = useSceneSound();
  const [menu, setMenu] = useState<{ title: string; options: Affordance[] } | null>(null);
  const [puzzle, setPuzzle] = useState<Affordance | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [feedback, setFeedback] = useState<(PuzzleFeedback & { actionId: string }) | null>(null);
  const [preview, setPreview] = useState<Record<string, number>>({});

  const fail = useCallback((e: unknown, fallback: string) => {
    cue("fail");
    toast({ kind: "error", title: e instanceof ClientApiError && e.status === 429 ? "Easy" : "That didn’t work", body: e instanceof ClientApiError ? e.message : fallback });
  }, [cue, toast]);

  const run = useCallback(async (a: Affordance, payload?: unknown) => {
    try {
      const res = await act(a.actionId, payload);
      if (!res) return;
      if (res.puzzle) {
        setFeedback({ actionId: a.actionId, ...res.puzzle });
        if (!res.puzzle.ok) { cue("fail"); return; }
        setPuzzle(null); cue("success");
      } else cue(a.verb === "take" ? "take" : "tap");
      if (res.event?.kind === "cinematic") { cue("event"); setEvent(res.event); }
      else if (res.event) setReading({ title: res.event.title, lines: res.event.lines });
      if (res.rewards) onRewards(res.rewards);
    } catch (e) { fail(e, "Check your connection and try again."); }
  }, [act, cue, fail, onRewards]);

  const pick = useCallback((a: Affordance) => {
    setMenu(null);
    if (a.verb === "puzzle" && a.puzzle) { setFeedback(null); setPuzzle(a); cue("tap"); return; }
    if (a.verb === "claim" && a.claim) {
      cue("tap");
      if (a.claim.artifact) onClaimArtifact(a.claim.artifact);
      else if (a.claim.clue) onClaimClue(a.claim.clue, state?.links.mystery ?? "");
      return;
    }
    void run(a);
  }, [run, cue, onClaimArtifact, onClaimClue, state?.links.mystery]);

  const byObject = useMemo(() => {
    const m = new Map<string, Affordance[]>();
    for (const a of state?.affordances ?? []) m.set(a.objectId, [...(m.get(a.objectId) ?? []), a]);
    return m;
  }, [state?.affordances]);

  const activate = useCallback((id: string) => {
    const list = byObject.get(id) ?? [];
    const fresh = list.filter((a) => !a.done);
    if (list.length === 1 || fresh.length === 1 && list.length === fresh.length) { pick(list[0]); return; }
    if (list.length) setMenu({ title: "What do you do?", options: [...fresh, ...list.filter((a) => a.done)] });
  }, [byObject, pick]);

  const objects = useMemo(() => ({
    Object: ({ id, x, y, w, h, children }: ObjectProps) => {
      const list = byObject.get(id) ?? [];
      const first = list.find((a) => !a.done) ?? list[0];
      return <SceneObject key={id} id={id} x={x} y={y} w={w} h={h} state={!list.length ? "idle" : list.some((a) => !a.done) ? "available" : "again"} label={first ? (list.length > 1 ? `${first.label} …` : first.label) : id} onActivate={activate}>{children}</SceneObject>;
    },
  }), [byObject, activate]);

  const flags = useMemo(() => new Set(state?.flags ?? []), [state?.flags]);
  const avail = useMemo(() => new Set((state?.affordances ?? []).filter((a) => !a.done).map((a) => a.actionId)), [state?.affordances]);

  const sceneProps: SceneProps | null = state && {
    flags, avail, stage: state.stage, accent, preview, objects,
    feedback: feedback ? { actionId: feedback.actionId, perSlot: feedback.perSlot } : null,
  };
  const entries = state ? trayEntries(state.inventory, state.notes) : [];
  const openEntry = (e: TrayEntry) => setReading({ title: e.name, lines: [e.detail] });

  const hint = async () => {
    try { const res = await act("hint"); if (res?.event) { cue("tap"); } } catch (e) { fail(e, "No hint right now."); }
  };
  const replay = async () => { try { await act("replay"); setFeedback(null); } catch (e) { fail(e, "Couldn’t reset this place."); } };

  const everything = state?.affordances ?? [];

  return (
    <>
      <style>{OBJECT_CSS}</style>
      <svg data-scene-quality={tier} viewBox="0 0 1200 700" preserveAspectRatio={wide ? "xMidYMax meet" : "xMidYMid slice"} className={`absolute z-10 w-full ${wide ? "inset-x-0 top-[calc(var(--nav-h)+176px)] h-[calc(100dvh-var(--nav-h)-184px)]" : "inset-0 h-full"}`} role="group" aria-label="The scene. Press Tab to move between things you can interact with." style={{ ["--exp-accent" as string]: accent, ...(wide ? { WebkitMaskImage: FEATHER, maskImage: FEATHER } : null) }}>
        {sceneProps && scene === "nocturne" && <NocturneStation {...sceneProps} />}
        {sceneProps && scene === "verdant" && <VerdantGreenhouse {...sceneProps} />}
        {sceneProps && scene === "abyss" && <AbyssChamber {...sceneProps} />}
        {sceneProps && scene === "mini" && <MiniScene {...sceneProps} location={locationSlug} spots={spots} />}
      </svg>

      {status === "loading" && <div className="plate absolute right-3 top-[calc(var(--nav-h)+10px)] z-20 p-4"><span className="mono">Entering…</span></div>}
      {status === "error" && (
        <div role="alert" className="plate absolute right-3 top-[calc(var(--nav-h)+10px)] z-20 max-w-xs p-4">
          <p className="text-sm">{error}</p><button onClick={() => void reload()} className="mono mt-2 min-h-11 border border-ink/30 px-3">Try again</button>
        </div>
      )}

      {state && (
        <>
          <ExplorationHint state={state} accent={accent} busy={busy} onHint={hint} onLook={() => setMenu({ title: "Things you can do here", options: everything })} />
          <InventoryTray entries={entries} accent={accent} onOpen={openEntry} />
          {persistence === "guest" && <p className="mono dim pointer-events-auto absolute right-3 top-[calc(var(--nav-h)+210px)] z-20 hidden max-w-[340px] text-xs md:block">Playing as a guest — <button className="underline" onClick={() => openAuthPrompt("Create an account to save your progress in every place and keep what you find.")}>sign in to save progress</button>.</p>}
          {state.done && state.stage === "complete" && (
            <div className="pointer-events-auto absolute right-3 top-[calc(var(--nav-h)+228px)] z-20 flex gap-2 md:top-[calc(var(--nav-h)+250px)]">
              {state.links.mystery && <a href={`/mysteries/${state.links.mystery}`} className="mono plate min-h-11 px-3 py-3" style={{ color: accent }}>Open investigation</a>}
              <button onClick={replay} className="mono plate min-h-11 px-3 py-3">Revisit as it was</button>
            </div>
          )}
        </>
      )}

      <AnimatePresence>
        {menu && <ObjectMenu key="menu" title={menu.title} options={menu.options} accent={accent} onPick={pick} onClose={() => setMenu(null)} />}
        {puzzle?.puzzle && <PuzzlePanel key="puzzle" spec={puzzle.puzzle} accent={accent} busy={busy} feedback={feedback?.actionId === puzzle.actionId ? feedback : null} onSubmit={(payload) => void run(puzzle, payload)} onClose={() => setPuzzle(null)} onPreview={setPreview} />}
        {reading && <InspectionView key="reading" title={reading.title} lines={reading.lines} accent={accent} onClose={() => setReading(null)} action={reading.action} />}
        {event && <WorldEventSequence key="event" event={event} accent={accent} reduced={reduced} onDone={() => setEvent(null)} />}
      </AnimatePresence>
    </>
  );
}
