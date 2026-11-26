/**
 * Pure quest reducer. Given a quest definition, a state and an action it returns the next state or throws an ApiError.
 * It knows nothing about HTTP or the database, which is what makes the transition rules directly testable.
 * Every puzzle answer lives in the definitions consumed here and is only ever compared server-side.
 */
import { ApiError, badRequest, conflict, forbidden, tooMany } from "@/lib/errors";
import type {
  Affordance, InventoryItem, Note, PublicEvent, PublicState, PuzzleFeedback, PuzzleSpec, SlotStatus, Verb,
} from "./types";

export type Req = { flags?: string[]; notFlags?: string[]; items?: string[] };
export type PuzzleDef = { spec: PuzzleSpec; cooldownMs?: number; check: (payload: unknown) => PuzzleFeedback };
export type ActionDef = {
  id: string;
  object: string;
  verb: Verb;
  label: string;
  /** Stages in which this action may run. Required: an action is never valid "everywhere". */
  in: string[];
  requires?: Req;
  /** Inspect-style actions can be repeated to re-read; everything else is one-shot. */
  repeatable?: boolean;
  title?: string;
  text?: string[];
  note?: Note;
  setFlags?: string[];
  addItems?: string[];
  removeItems?: string[];
  advance?: string;
  challenge?: string;
  completes?: boolean;
  puzzle?: PuzzleDef;
  cinematic?: string;
  claim?: { artifact?: string; clue?: string };
};
export type StageDef = { id: string; objective: string; hints: string[] };
export type ItemDef = { name: string; glyph: string; detail: string };
export type QuestDef = {
  id: string;
  world: string;
  location: string;
  title: string;
  stages: StageDef[]; // the last stage must have id "complete"
  items: Record<string, ItemDef>;
  actions: ActionDef[];
  /** Existing artifact (must belong to this location) granted idempotently on completion. */
  rewardArtifact: string;
  /** Existing artifact / clue slugs that unlock for claiming through the original endpoints once complete. */
  links: { artifacts: string[]; clues: string[]; mystery?: string };
};

export type RawState = {
  stage: string;
  flags: string[];
  inventory: string[];
  completed: string[];
  counters: Record<string, number>;
  replayCount: number;
};

export const initialState = (q: QuestDef): RawState => ({ stage: q.stages[0].id, flags: [], inventory: [], completed: [], counters: {}, replayCount: 0 });
const stageIndex = (q: QuestDef, id: string) => q.stages.findIndex((s) => s.id === id);

function meets(a: ActionDef, s: RawState): boolean {
  if (!a.in.includes(s.stage)) return false;
  const r = a.requires;
  if (!r) return true;
  if (r.flags?.some((f) => !s.flags.includes(f))) return false;
  if (r.notFlags?.some((f) => s.flags.includes(f))) return false;
  if (r.items?.some((i) => !s.inventory.includes(i))) return false;
  return true;
}
const done = (a: ActionDef, s: RawState) => s.flags.includes(`did:${a.id}`);

export function toPublic(q: QuestDef, s: RawState): PublicState {
  const idx = stageIndex(q, s.stage);
  const stage = q.stages[idx];
  const complete = s.stage === "complete";
  const affordances: Affordance[] = [];
  for (const a of q.actions) {
    if (!meets(a, s)) continue;
    const isDone = done(a, s);
    if (isDone && !a.repeatable) continue;
    affordances.push({ actionId: a.id, objectId: a.object, verb: a.verb, label: a.label, done: isDone, puzzle: a.puzzle?.spec, claim: a.claim });
  }
  const notes = q.actions.filter((a) => a.note && s.flags.includes(`did:${a.id}`)).map((a) => a.note!);
  const used = Math.min(s.counters[`h:${s.stage}`] ?? 0, stage.hints.length);
  return {
    schema: 1, questId: q.id, title: q.title, stage: s.stage, stageIndex: idx, stageCount: q.stages.length,
    objective: stage.objective,
    flags: s.flags.filter((f) => !f.startsWith("did:")),
    inventory: s.inventory.filter((i) => q.items[i]).map((i): InventoryItem => ({ id: i, ...q.items[i] })),
    completed: s.completed, notes,
    hints: stage.hints.slice(0, used), hintsRemaining: stage.hints.length - used,
    affordances, links: complete || s.completed.includes(q.id) ? q.links : { artifacts: [], clues: [], mystery: q.links.mystery },
    done: s.completed.includes(q.id), replayCount: s.replayCount,
  };
}

export type StepResult = {
  state: RawState;
  event?: PublicEvent;
  puzzle?: PuzzleFeedback;
  /** true only on the transition that completes the quest; the caller grants rewards then (and idempotently). */
  questCompleted: boolean;
  /** persist `state` even though nothing "happened" (failed puzzle attempts are counted). */
  persist: boolean;
};

const uniq = (xs: string[]) => [...new Set(xs)];

export function performAction(q: QuestDef, prev: RawState, actionId: string, payload: unknown, now: number): StepResult {
  const s: RawState = { ...prev, flags: [...prev.flags], inventory: [...prev.inventory], completed: [...prev.completed], counters: { ...prev.counters } };

  if (actionId === "hint") {
    const st = q.stages[stageIndex(q, s.stage)];
    const used = s.counters[`h:${s.stage}`] ?? 0;
    if (used >= st.hints.length) throw conflict("There are no further hints for this part.", "NO_MORE_HINTS");
    s.counters[`h:${s.stage}`] = used + 1;
    return { state: s, questCompleted: false, persist: true, event: { id: `hint-${s.stage}-${used}`, kind: "text", title: "A thought", lines: [st.hints[used]] } };
  }

  const a = q.actions.find((x) => x.id === actionId);
  if (!a) throw badRequest("That action does not exist here.");
  if (!a.in.includes(s.stage)) throw conflict("That is not possible right now.", "ACTION_NOT_AVAILABLE");
  if (!meets(a, s)) throw conflict("You are missing something you need for that.", "ACTION_NOT_AVAILABLE");
  if (done(a, s) && !a.repeatable) throw conflict("You have already done that.", "ALREADY_DONE");

  let feedback: PuzzleFeedback | undefined;
  if (a.puzzle) {
    const last = s.counters[`t:${a.id}`] ?? 0;
    const wait = (a.puzzle.cooldownMs ?? 1200) - (now - last);
    if (wait > 0) throw tooMany("The mechanism is still settling. Give it a moment.");
    feedback = a.puzzle.check(payload); // throws 422 on malformed payloads
    s.counters[`t:${a.id}`] = now;
    s.counters[`a:${a.id}`] = (s.counters[`a:${a.id}`] ?? 0) + 1;
    if (!feedback.ok) return { state: s, puzzle: feedback, questCompleted: false, persist: true };
  }

  s.flags = uniq([...s.flags, `did:${a.id}`, ...(a.setFlags ?? [])]);
  if (a.removeItems) s.inventory = s.inventory.filter((i) => !a.removeItems!.includes(i));
  if (a.addItems) s.inventory = uniq([...s.inventory, ...a.addItems]);
  if (a.challenge) s.completed = uniq([...s.completed, a.challenge]);

  let questCompleted = false;
  if (a.advance) {
    if (stageIndex(q, a.advance) !== stageIndex(q, s.stage) + 1) throw new ApiError(500, "INTERNAL", "Invalid stage transition in quest definition.");
    s.stage = a.advance;
  }
  if (a.completes) {
    if (a.advance !== "complete") throw new ApiError(500, "INTERNAL", "Completing action must advance to the complete stage.");
    if (!s.completed.includes(q.id)) { s.completed = uniq([...s.completed, q.id]); questCompleted = true; }
  }
  const lines = [...(a.text ?? []), ...(feedback?.ok ? [feedback.feedback] : [])];
  const event: PublicEvent | undefined = lines.length || a.cinematic
    ? { id: a.id, kind: a.cinematic ? "cinematic" : "text", title: a.title, lines, cinematic: a.cinematic }
    : undefined;
  return { state: s, event, puzzle: feedback, questCompleted, persist: true };
}

/** Intentional replay: only after completion; keeps `completed` and counters of rewards so nothing is re-granted. */
export function replay(q: QuestDef, prev: RawState): RawState {
  if (!prev.completed.includes(q.id) || prev.stage !== "complete") throw forbidden("Finish this place before revisiting it.");
  return { ...initialState(q), completed: prev.completed, replayCount: prev.replayCount + 1 };
}

/** Defensive upgrade path for rows written by older/newer definitions: drop unknown ids, fall back to the first stage. */
export function sanitizeState(q: QuestDef, raw: Partial<RawState> | null): RawState {
  if (!raw) return initialState(q);
  const known = new Set(q.stages.map((x) => x.id));
  const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const ctr: Record<string, number> = {};
  if (raw.counters && typeof raw.counters === "object") for (const [k, v] of Object.entries(raw.counters)) if (Number.isFinite(v)) ctr[k] = v as number;
  const completed = strings(raw.completed);
  const stage = raw.stage && known.has(raw.stage) ? raw.stage : completed.includes(q.id) ? "complete" : q.stages[0].id;
  return {
    stage, flags: strings(raw.flags), inventory: strings(raw.inventory).filter((i) => q.items[i]),
    completed, counters: ctr, replayCount: Number.isInteger(raw.replayCount) ? Math.max(0, raw.replayCount as number) : 0,
  };
}

/* ───────────── puzzle checkers (server-side only) ───────────── */

const bad = (m: string, d?: Record<string, string>) => new ApiError(422, "VALIDATION", m, d);
const summary = (n: number, total: number, what: string) => (n === total ? `All ${total} ${what} are right.` : `${n} of ${total} ${what} are right.`);

/** Ordered picks. Exact positional match; feedback reports positions only, never which symbol belongs where. */
export function sequenceCheck(solution: string[], validIds: string[], opts: { allowRepeats?: boolean; what?: string; successText?: string } = {}) {
  return (payload: unknown): PuzzleFeedback => {
    const ans = (payload as { answer?: unknown } | null)?.answer;
    if (!Array.isArray(ans) || ans.length !== solution.length || ans.some((x) => typeof x !== "string")) throw bad(`Provide exactly ${solution.length} choices.`, { answer: "Wrong length." });
    if (ans.some((x) => !validIds.includes(x))) throw bad("Unknown choice.", { answer: "Unknown option." });
    if (!opts.allowRepeats && new Set(ans).size !== ans.length) throw bad("Each choice can be used once.", { answer: "Duplicate choice." });
    const per: SlotStatus[] = (ans as string[]).map((x, i) => (x === solution[i] ? "ok" : "off"));
    const n = per.filter((p) => p === "ok").length;
    return { ok: n === solution.length, feedback: n === solution.length ? opts.successText ?? "It all falls into place." : summary(n, solution.length, opts.what ?? "positions"), perSlot: per };
  };
}

export function assignCheck(solution: Record<string, string>, validOptionIds: string[], opts: { what?: string; successText?: string; exclusive?: boolean } = {}) {
  const slots = Object.keys(solution);
  return (payload: unknown): PuzzleFeedback => {
    const ans = (payload as { answer?: unknown } | null)?.answer;
    if (!ans || typeof ans !== "object" || Array.isArray(ans)) throw bad("Assign every slot.", { answer: "Expected an object." });
    const rec = ans as Record<string, unknown>;
    if (Object.keys(rec).length !== slots.length || slots.some((k) => typeof rec[k] !== "string" || !validOptionIds.includes(rec[k] as string))) throw bad("Assign every slot to one valid option.", { answer: "Incomplete or unknown assignment." });
    if (opts.exclusive && new Set(Object.values(rec)).size !== slots.length) throw bad("Each option can be used once.", { answer: "Duplicate option." });
    const per: SlotStatus[] = slots.map((k) => (rec[k] === solution[k] ? "ok" : "off"));
    const n = per.filter((p) => p === "ok").length;
    return { ok: n === slots.length, feedback: n === slots.length ? opts.successText ?? "Everything settles into place." : summary(n, slots.length, opts.what ?? "settings"), perSlot: per };
  };
}

/** Analog dials. "close" means within three tolerances, so a fair player can home in but not read the answer off. */
export function dialsCheck(target: Record<string, number>, ranges: Record<string, { min: number; max: number }>, tol: Record<string, number>, opts: { what?: string; successText?: string } = {}) {
  const ids = Object.keys(target);
  return (payload: unknown): PuzzleFeedback => {
    const v = (payload as { values?: unknown } | null)?.values;
    if (!v || typeof v !== "object" || Array.isArray(v)) throw bad("Set every dial.", { values: "Expected an object." });
    const rec = v as Record<string, unknown>;
    if (Object.keys(rec).length !== ids.length) throw bad("Set every dial.", { values: "Wrong dials." });
    for (const id of ids) {
      const x = rec[id];
      if (typeof x !== "number" || !Number.isFinite(x) || x < ranges[id].min || x > ranges[id].max) throw bad("A dial is out of range.", { values: id });
    }
    const per: SlotStatus[] = ids.map((id) => { const d = Math.abs((rec[id] as number) - target[id]); return d <= (tol[id] ?? 0) ? "ok" : d <= 3 * Math.max(tol[id] ?? 0, 1) ? "close" : "off"; });
    const n = per.filter((p) => p === "ok").length;
    return { ok: n === ids.length, feedback: n === ids.length ? opts.successText ?? "The readings lock." : `${n} of ${ids.length} ${opts.what ?? "readings"} lock. ${per.some((p) => p === "close") ? "One is close." : ""}`.trim(), perSlot: per };
  };
}
