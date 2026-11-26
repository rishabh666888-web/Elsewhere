import { describe, expect, it } from "vitest";
import { initialState, performAction, replay, sanitizeState, toPublic, type QuestDef, type RawState } from "@/features/experience/engine";
import { QUESTS, questFor } from "@/features/experience/quests";
import { nocturneStation as N } from "@/features/experience/quests/nocturne";
import { systemArtifacts, systemClues, systemWorlds } from "@/seed/content";
import { EXPERIENCE_LOCATIONS } from "@/features/experience/catalog";

import { ANSWERS } from "./quest-answers";

function walk(q: QuestDef) {
  let s = initialState(q), t = 1_000_000, completedAt = -1;
  for (let i = 0; i < 60 && s.stage !== "complete"; i++) {
    const a = toPublic(q, s).affordances.find((x) => x.verb !== "claim" && !x.done);
    expect(a, `${q.id} stuck in stage ${s.stage}`).toBeTruthy();
    const step = performAction(q, s, a!.actionId, ANSWERS[q.location]?.[a!.actionId], (t += 5000));
    if (step.questCompleted) completedAt = i;
    s = step.state;
  }
  return { s, completedAt };
}

describe("quest definitions are structurally sound", () => {
  it("covers all twelve visible seeded locations exactly once", () => {
    expect(QUESTS).toHaveLength(12);
    expect(new Set(QUESTS.map((q) => q.location)).size).toBe(12);
  });

  for (const q of QUESTS) {
    it(`${q.id}: valid stages, transitions and rewards`, () => {
      expect(q.stages.at(-1)!.id).toBe("complete");
      const ids = q.stages.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const a of q.actions) {
        for (const st of a.in) expect(ids, `${a.id} references unknown stage ${st}`).toContain(st);
        if (a.advance) expect(Math.min(...a.in.map((st) => ids.indexOf(st))) + 1 <= ids.indexOf(a.advance)).toBe(true);
        for (const it of [...(a.addItems ?? []), ...(a.removeItems ?? []), ...(a.requires?.items ?? [])]) expect(q.items[it], `${a.id} item ${it}`).toBeTruthy();
        if (a.puzzle) expect(a.verb).toBe("puzzle");
        if (a.claim) expect(a.verb).toBe("claim");
      }
      expect(new Set(q.actions.map((a) => a.id)).size).toBe(q.actions.length);
      const art = systemArtifacts.find((a) => a.slug === q.rewardArtifact);
      expect(art?.location, "reward artifact lives in this location and is not a mystery reward").toBe(q.location);
      expect(art?.isReward).toBeFalsy();
      for (const slug of q.links.artifacts) expect(systemArtifacts.some((a) => a.slug === slug)).toBe(true);
      for (const slug of q.links.clues) expect(systemClues.some((c) => c.slug === slug)).toBe(true);
      expect(questFor(q.world, q.location)).toBe(q);
    });

    it(`${q.id}: is completable from the first interaction, completing exactly once`, () => {
      const { s } = walk(q);
      expect(s.stage).toBe("complete");
      expect(s.completed).toContain(q.id);
      expect(toPublic(q, s).done).toBe(true);
      expect(toPublic(q, s).links.artifacts).toEqual(q.links.artifacts);
    });
  }
});

describe("client catalog stays in sync with the server quests", () => {
  it("lists exactly the quest locations, in the right worlds, all visible seeded locations", () => {
    expect(Object.keys(EXPERIENCE_LOCATIONS).sort()).toEqual(QUESTS.map((q) => q.location).sort());
    for (const q of QUESTS) expect(EXPERIENCE_LOCATIONS[q.location].world).toBe(q.world);
    const visible = systemWorlds.flatMap((w) => w.locations.filter((l) => !l.hidden).map((l) => l.slug));
    expect(visible.sort()).toEqual(Object.keys(EXPERIENCE_LOCATIONS).sort()); // no stale "?" location is left behind
  });
});

describe("Nocturne: transition rules and exploit attempts", () => {
  const T = 5_000_000;
  const go = (s: RawState, id: string, payload?: unknown, now = T) => performAction(N, s, id, payload, now);
  const reach = (stage: string) => { // replays the legitimate route up to a stage
    let s = initialState(N);
    const order = ["inspect-panel", "inspect-cabinet", "take-fuse", "inspect-noticeboard", "take-diagram", "use-fuse"];
    for (const id of order) { s = go(s, id, undefined, T).state; if (s.stage === stage) return s; }
    s = go(s, "set-breakers", { answer: ["reserve", "signals", "platform", "lock"] }, T).state;
    if (s.stage === stage) return s;
    for (const id of ["enter-control-room", "read-logbook"]) s = go(s, id).state;
    s = go(s, "call-train", { values: { hour: 3, minute: 17, platform: 9 } }).state;
    if (s.stage === stage) return s;
    return s;
  };
  const seated = () => ["board-train", "inspect-seat"].reduce((st, id) => go(st, id).state, reach("arrival"));

  it("rejects unknown actions", () => {
    expect(() => go(initialState(N), "win-game")).toThrowError(expect.objectContaining({ status: 400 }));
  });

  it("cannot jump to the end: every later action is refused from the first stage", () => {
    const s = initialState(N);
    for (const id of ["take-ticket", "call-train", "set-breakers", "use-fuse", "take-fuse", "board-train", "view-ticket"])
      expect(() => go(s, id, { answer: ["reserve", "signals", "platform", "lock"], values: { hour: 3, minute: 17, platform: 9 } }), id).toThrowError(expect.objectContaining({ status: 409 }));
  });

  it("requires the items and flags a step depends on", () => {
    let s = reach("search");
    expect(() => go(s, "take-fuse")).toThrowError(expect.objectContaining({ code: "ACTION_NOT_AVAILABLE" })); // cabinet not searched yet
    expect(() => go(s, "use-fuse")).toThrowError(expect.objectContaining({ code: "ACTION_NOT_AVAILABLE" })); // no fuse in hand
    s = go(s, "inspect-cabinet").state; s = go(s, "take-fuse").state; s = go(s, "use-fuse").state;
    expect(s.stage).toBe("circuit");
    expect(() => go(s, "set-breakers", { answer: ["reserve", "signals", "platform", "lock"] })).toThrowError(expect.objectContaining({ code: "ACTION_NOT_AVAILABLE" })); // schematic not taken
  });

  it("items found early can be taken before the panel is inspected, and still do not skip anything", () => {
    let s = initialState(N);
    s = go(go(s, "inspect-cabinet").state, "take-fuse").state;
    s = go(go(s, "inspect-noticeboard").state, "take-diagram").state;
    expect(s.stage).toBe("dark");
    expect(s.inventory.sort()).toEqual(["diagram", "fuse"]);
    expect(() => go(s, "use-fuse")).toThrowError(expect.objectContaining({ code: "ACTION_NOT_AVAILABLE" })); // panel not yet examined
    expect(() => go(s, "set-breakers", { answer: ["reserve", "signals", "platform", "lock"] })).toThrowError(expect.objectContaining({ status: 409 }));
  });

  it("one-shot actions cannot be repeated (no duplicate items)", () => {
    const s = go(go(reach("search"), "inspect-cabinet").state, "take-fuse").state;
    expect(() => go(s, "take-fuse")).toThrowError(expect.objectContaining({ code: "ALREADY_DONE" }));
    expect(s.inventory.filter((i) => i === "fuse")).toHaveLength(1);
  });

  it("wrong puzzle answers give positional feedback, count attempts and do not advance", () => {
    const s = reach("circuit");
    const r = go(s, "set-breakers", { answer: ["reserve", "platform", "signals", "lock"] });
    expect(r.puzzle).toMatchObject({ ok: false, feedback: "2 of 4 breakers are right.", perSlot: ["ok", "off", "off", "ok"] });
    expect(r.state.stage).toBe("circuit");
    expect(r.state.flags).not.toContain("power-restored");
    expect(r.state.counters["a:set-breakers"]).toBe(1);
    expect(r.persist).toBe(true);
  });

  it("throttles rapid guessing", () => {
    const s = reach("circuit");
    const first = go(s, "set-breakers", { answer: ["lock", "platform", "signals", "reserve"] }, T);
    expect(() => go(first.state, "set-breakers", { answer: ["reserve", "signals", "platform", "lock"] }, T + 200)).toThrowError(expect.objectContaining({ status: 429 }));
    expect(go(first.state, "set-breakers", { answer: ["reserve", "signals", "platform", "lock"] }, T + 1500).puzzle?.ok).toBe(true);
  });

  it("validates puzzle payloads", () => {
    const s = reach("circuit");
    for (const bad of [undefined, null, {}, { answer: "reserve" }, { answer: ["reserve"] }, { answer: ["reserve", "reserve", "reserve", "reserve"] }, { answer: ["a", "b", "c", "d"] }, { answer: [1, 2, 3, 4] }])
      expect(() => go(s, "set-breakers", bad), JSON.stringify(bad)).toThrowError(expect.objectContaining({ status: 422 }));
    const p = reach("powered");
    const ps = go(go(p, "enter-control-room").state, "read-logbook").state;
    for (const bad of [{ values: { hour: 3, minute: 17 } }, { values: { hour: "3", minute: 17, platform: 9 } }, { values: { hour: 99, minute: 17, platform: 9 } }, { values: { hour: 3, minute: NaN, platform: 9 } }, { values: [3, 17, 9] }])
      expect(() => go(ps, "call-train", bad), JSON.stringify(bad)).toThrowError(expect.objectContaining({ status: 422 }));
  });

  it("ignores state smuggled in through the payload", () => {
    const s = reach("circuit");
    const r = go(s, "set-breakers", { answer: ["lock", "platform", "signals", "reserve"], stage: "complete", flags: ["power-restored"], inventory: ["fuse"], completed: [N.id] });
    expect(r.state.stage).toBe("circuit");
    expect(r.state.flags).not.toContain("power-restored");
    expect(r.state.completed).not.toContain(N.id);
  });

  it("completes only via the final action, and only once", () => {
    expect(() => go(reach("arrival"), "take-ticket")).toThrowError(expect.objectContaining({ code: "ACTION_NOT_AVAILABLE" })); // must board and look first
    const r = go(seated(), "take-ticket");
    expect(r).toMatchObject({ questCompleted: true });
    expect(r.state.stage).toBe("complete");
    expect(() => go(r.state, "take-ticket")).toThrowError(expect.objectContaining({ status: 409 }));
  });

  it("does not leak the schematic, notes or hints early", () => {
    const early = JSON.stringify(toPublic(N, initialState(N)));
    for (const secret of ["reserve cell", "heart first", "03:17 · PLATFORM 9", "platform where the cabinet"]) expect(early.toLowerCase()).not.toContain(secret.toLowerCase());
    expect(toPublic(N, initialState(N)).inventory).toEqual([]);
  });

  it("hints are tiered, non-spoiling at first, and finite", () => {
    let s = reach("circuit"); const seen: string[] = [];
    for (let i = 0; i < 3; i++) { const r = go(s, "hint"); s = r.state; seen.push(r.event!.lines[0]); }
    expect(toPublic(N, s).hintsRemaining).toBe(0);
    expect(seen[0]).not.toMatch(/reserve|signals|platform|lock/i);
    expect(() => go(s, "hint")).toThrowError(expect.objectContaining({ code: "NO_MORE_HINTS" }));
  });

  it("replay is only possible after completion, keeps credit, and resets the world", () => {
    expect(() => replay(N, initialState(N))).toThrowError(expect.objectContaining({ status: 403 }));
    const done = go(seated(), "take-ticket").state;
    const again = replay(N, done);
    expect(again).toMatchObject({ stage: "dark", flags: [], inventory: [], replayCount: 1 });
    expect(again.completed).toContain(N.id);
    expect(go(go(go(go(go(go(again, "inspect-panel").state, "inspect-cabinet").state, "take-fuse").state, "inspect-noticeboard").state, "take-diagram").state, "use-fuse").state.stage).toBe("circuit");
  });

  it("sanitizes stale or hostile stored state", () => {
    const s = sanitizeState(N, { stage: "removed-stage", flags: ["x", 5 as never], inventory: ["fuse", "ghost-item"], completed: [], counters: { a: 1, b: NaN as never } });
    expect(s.stage).toBe("dark");
    expect(s.flags).toEqual(["x"]);
    expect(s.inventory).toEqual(["fuse"]);
    expect(s.counters).toEqual({ a: 1 });
    expect(sanitizeState(N, { stage: "gone", completed: [N.id] }).stage).toBe("complete");
  });
});
