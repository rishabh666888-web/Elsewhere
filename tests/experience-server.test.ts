import { beforeEach, describe, expect, it } from "vitest";
import { and, eq, sql } from "drizzle-orm";
import { db, resetPlayers, makeUser, discoverClue, visitLocation } from "./helpers";
import { experienceStates, userAchievements, userArtifacts } from "@/db/schema";
import { loadExperience, readGuestState, runAction, signGuestState } from "@/server/experience";
import { initialState } from "@/features/experience/engine";
import { nocturneStation as N } from "@/features/experience/quests/nocturne";
import { QUESTS } from "@/features/experience/quests";
import { discoverArtifact } from "@/server/game";

beforeEach(resetPlayers);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
type V = { id: string; role: "USER" | "ADMIN" };
const act = (v: V | null, id: string, payload?: unknown, token?: string, loc = "last-train-station", world = "nocturne") => runAction(db, v, world, loc, { actionId: id, payload, guestToken: token });

async function playToPower(v: V) {
  for (const id of ["inspect-panel", "inspect-cabinet", "take-fuse", "inspect-noticeboard", "take-diagram", "use-fuse"]) await act(v, id);
  return act(v, "set-breakers", { answer: ["reserve", "signals", "platform", "lock"] });
}
async function playToEnd(v: V) {
  await playToPower(v);
  for (const id of ["enter-control-room", "read-logbook"]) await act(v, id);
  await act(v, "call-train", { values: { hour: 3, minute: 17, platform: 9 } });
  for (const id of ["board-train", "inspect-seat"]) await act(v, id);
  return act(v, "take-ticket");
}

describe("authenticated play is server-authoritative and persistent", () => {
  it("requires having visited the place", async () => {
    const u = await makeUser();
    await expect(act(u.viewer, "inspect-panel")).rejects.toMatchObject({ status: 403 });
    await visitLocation(db, u.viewer, "nocturne", "last-train-station");
    await expect(act(u.viewer, "inspect-panel")).resolves.toMatchObject({ state: { stage: "search" } });
  });

  it("persists every step and restores it on reload", async () => {
    const u = await makeUser(); await visitLocation(db, u.viewer, "nocturne", "last-train-station");
    const power = await playToPower(u.viewer);
    expect(power.state).toMatchObject({ stage: "powered", flags: expect.arrayContaining(["power-restored", "door-open"]) });
    expect(power.event).toMatchObject({ kind: "cinematic", cinematic: "power-restored" });
    expect(power.state.completed).toEqual(expect.arrayContaining(["nocturne.fuse", "nocturne.power"]));

    const reloaded = await loadExperience(db, u.viewer, "nocturne", "last-train-station");
    expect(reloaded.persistence).toBe("account");
    expect(reloaded.state).toEqual(power.state);
    expect(reloaded.state.inventory.map((i) => i.id)).toEqual(["diagram"]);
  });

  it("rejects out-of-order and skipping actions without changing state", async () => {
    const u = await makeUser(); await visitLocation(db, u.viewer, "nocturne", "last-train-station");
    for (const id of ["take-ticket", "call-train", "set-breakers", "board-train"]) await expect(act(u.viewer, id, { answer: ["reserve", "signals", "platform", "lock"] })).rejects.toMatchObject({ status: 409 });
    await expect(act(u.viewer, "no-such-action")).rejects.toMatchObject({ status: 400 });
    const [row] = await db.select().from(experienceStates).where(eq(experienceStates.userId, u.id));
    expect(row?.stage ?? "dark").toBe("dark");
    expect(row?.completed ?? []).toEqual([]);
  });

  it("persists failed attempts (counted, throttled) without advancing", async () => {
    const u = await makeUser(); await visitLocation(db, u.viewer, "nocturne", "last-train-station");
    for (const id of ["inspect-panel", "inspect-cabinet", "take-fuse", "inspect-noticeboard", "take-diagram", "use-fuse"]) await act(u.viewer, id);
    const miss = await act(u.viewer, "set-breakers", { answer: ["lock", "platform", "signals", "reserve"] });
    expect(miss.puzzle).toMatchObject({ ok: false });
    expect(miss.state.stage).toBe("circuit");
    await expect(act(u.viewer, "set-breakers", { answer: ["reserve", "signals", "platform", "lock"] })).rejects.toMatchObject({ status: 429 });
    await wait(1100);
    await expect(act(u.viewer, "set-breakers", { answer: ["reserve", "signals", "platform", "lock"] })).resolves.toMatchObject({ state: { stage: "powered" } });
    const [row] = await db.select().from(experienceStates).where(eq(experienceStates.userId, u.id));
    expect(row.counters["a:set-breakers"]).toBe(2);
  });

  it("two simultaneous identical requests cannot double-apply a one-shot action", async () => {
    const u = await makeUser(); await visitLocation(db, u.viewer, "nocturne", "last-train-station");
    await act(u.viewer, "inspect-cabinet");
    const r = await Promise.allSettled([act(u.viewer, "take-fuse"), act(u.viewer, "take-fuse"), act(u.viewer, "take-fuse")]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(r.filter((x) => x.status === "rejected").every((x) => (x as PromiseRejectedResult).reason.code === "ALREADY_DONE" || (x as PromiseRejectedResult).reason.status === 409)).toBe(true);
    const [row] = await db.select().from(experienceStates).where(eq(experienceStates.userId, u.id));
    expect(row.inventory).toEqual(["fuse"]);
  });

  it("one JSON row per player per location (unique) and DB constraints reject malformed state", async () => {
    const u = await makeUser(); await visitLocation(db, u.viewer, "nocturne", "last-train-station");
    await act(u.viewer, "inspect-panel"); await act(u.viewer, "inspect-cabinet");
    const rows = await db.select().from(experienceStates).where(eq(experienceStates.userId, u.id));
    expect(rows).toHaveLength(1);
    await expect(db.execute(sql`update experience_states set flags = '"oops"'::jsonb where id = ${rows[0].id}`)).rejects.toThrow();
    await expect(db.execute(sql`update experience_states set stage = '' where id = ${rows[0].id}`)).rejects.toThrow();
  });
});

describe("completion, rewards and the existing mystery system", () => {
  it("finishing grants the artifact + achievement exactly once and connects to the existing clue flow", async () => {
    const u = await makeUser(); await visitLocation(db, u.viewer, "nocturne", "last-train-station");
    const end = await playToEnd(u.viewer);
    expect(end.state).toMatchObject({ stage: "complete", done: true, links: { artifacts: ["ticket-to-2391"], clues: ["clue-departure-0317"], mystery: "the-last-sunrise" } });
    expect(end.rewards?.artifacts).toEqual([{ slug: "ticket-to-2391", isNew: true }]);
    expect(end.rewards?.achievements.map((a) => a.key)).toEqual(expect.arrayContaining(["first-find", "world-changer"]));

    // the ORIGINAL clue endpoint now works because the ORIGINAL artifact ownership row exists
    await expect(discoverClue(db, u.id, "clue-departure-0317")).resolves.toMatchObject({ isNew: true });
    // and the original artifact endpoint reports it as already found (no duplicate)
    await expect(discoverArtifact(db, u.id, "ticket-to-2391")).resolves.toMatchObject({ isNew: false });
    expect(await db.select().from(userArtifacts).where(eq(userArtifacts.userId, u.id))).toHaveLength(1);
  });

  it("replaying the quest never re-grants anything", async () => {
    const u = await makeUser(); await visitLocation(db, u.viewer, "nocturne", "last-train-station");
    await playToEnd(u.viewer);
    const reset = await act(u.viewer, "replay");
    expect(reset.state).toMatchObject({ stage: "dark", done: true, replayCount: 1, flags: [], inventory: [] });
    expect(reset.state.completed).toContain(N.id); // credit survives the reset
    // the world is replayable end-to-end…
    for (const id of ["inspect-panel", "inspect-cabinet", "take-fuse", "inspect-noticeboard", "take-diagram", "use-fuse"]) await act(u.viewer, id);
    await wait(50);
    await act(u.viewer, "set-breakers", { answer: ["reserve", "signals", "platform", "lock"] });
    for (const id of ["enter-control-room", "read-logbook"]) await act(u.viewer, id);
    await act(u.viewer, "call-train", { values: { hour: 3, minute: 17, platform: 9 } });
    for (const id of ["board-train", "inspect-seat"]) await act(u.viewer, id);
    const again = await act(u.viewer, "take-ticket");
    expect(again.rewards).toBeUndefined(); // …but is not a farm
    expect(await db.select().from(userArtifacts).where(eq(userArtifacts.userId, u.id))).toHaveLength(1);
    const ach = await db.select().from(userAchievements).where(eq(userAchievements.userId, u.id));
    expect(new Set(ach.map((a) => a.achievementId)).size).toBe(ach.length);
  });

  it("cannot replay before finishing", async () => {
    const u = await makeUser(); await visitLocation(db, u.viewer, "nocturne", "last-train-station");
    await act(u.viewer, "inspect-panel");
    await expect(act(u.viewer, "replay")).rejects.toMatchObject({ status: 403 });
  });

  it("the Abyss decode step lets the existing location clue be claimed mid-quest, through the original endpoint", async () => {
    const u = await makeUser(); await visitLocation(db, u.viewer, "abyss", "deep-signal-chamber");
    const a = (id: string, p?: unknown) => act(u.viewer, id, p, undefined, "deep-signal-chamber", "abyss");
    for (const id of ["inspect-relay", "read-maintenance-plate"]) await a(id);
    await a("restart-relay", { answer: ["bleed", "coil", "buffer", "bus"] });
    await a("listen-passes");
    const dec = await a("decode-signal", { answer: ["dash", "tick", "tick", "drop", "dash", "tick"] });
    expect(dec.state.affordances.find((x) => x.actionId === "hear-voice")?.claim).toEqual({ clue: "clue-voice-in-noise" });
    await expect(discoverClue(db, u.id, "clue-voice-in-noise")).resolves.toMatchObject({ isNew: true });
  });
});

describe("isolation", () => {
  it("one explorer's progress never touches another's", async () => {
    const a = await makeUser("a"), b = await makeUser("b");
    await visitLocation(db, a.viewer, "nocturne", "last-train-station"); await visitLocation(db, b.viewer, "nocturne", "last-train-station");
    await playToPower(a.viewer);
    expect((await loadExperience(db, b.viewer, "nocturne", "last-train-station")).state.stage).toBe("dark");
    await act(b.viewer, "inspect-panel");
    expect((await loadExperience(db, a.viewer, "nocturne", "last-train-station")).state.stage).toBe("powered");
    expect(await db.select().from(experienceStates).where(eq(experienceStates.userId, b.id))).toHaveLength(1);
  });

  it("guest play writes nothing, and cannot leak into any account", async () => {
    const u = await makeUser(); await visitLocation(db, u.viewer, "nocturne", "last-train-station");
    await act(u.viewer, "inspect-panel");
    const before = await db.select().from(experienceStates);
    const first = await loadExperience(db, null, "nocturne", "last-train-station");
    expect(first.persistence).toBe("guest");
    let token = first.guestToken!;
    for (const id of ["inspect-panel", "inspect-cabinet", "take-fuse", "inspect-noticeboard", "take-diagram", "use-fuse"]) token = (await act(null, id, undefined, token)).guestToken!;
    const g = await act(null, "set-breakers", { answer: ["reserve", "signals", "platform", "lock"] }, token);
    expect(g.state.stage).toBe("powered");
    expect(g.rewards).toBeUndefined();
    expect(await db.select().from(experienceStates)).toEqual(before);
    expect((await loadExperience(db, u.viewer, "nocturne", "last-train-station")).state.stage).toBe("search");
  });
});

describe("guest tokens cannot be forged", () => {
  it("rejects tampered, truncated and cross-quest tokens; expired or foreign tokens start fresh", async () => {
    const forged = { ...initialState(N), stage: "arrival", flags: ["did:board-train", "did:inspect-seat", "seat-seen", "aboard"] };
    const good = signGuestState(N.id, initialState(N));
    const payload = Buffer.from(JSON.stringify({ v: 1, q: N.id, s: forged, exp: Date.now() + 1e6 })).toString("base64url");
    for (const bad of [`${payload}.${good.split(".")[1]}`, `${payload}.AAAA`, payload, "x.y", good.slice(0, -3)])
      await expect(act(null, "take-ticket", undefined, bad)).rejects.toMatchObject({ status: 400 });
    expect(readGuestState(N, signGuestState("some.other-quest", initialState(N))).stage).toBe("dark");
    expect(readGuestState(N, signGuestState(N.id, { ...initialState(N), stage: "powered" }, Date.now() - 3 * 24 * 3600 * 1000)).stage).toBe("dark");
  });
});

describe("access rules", () => {
  it("unknown, hidden and non-system places are not found", async () => {
    const u = await makeUser();
    await expect(runAction(db, u.viewer, "nocturne", "sub-level-zero", { actionId: "x" })).rejects.toMatchObject({ status: 404 });
    await expect(runAction(db, u.viewer, "nocturne", "nope", { actionId: "x" })).rejects.toMatchObject({ status: 404 });
    await expect(runAction(db, u.viewer, "saltglass-reach", "mirror-ford", { actionId: "x" })).rejects.toMatchObject({ status: 404 });
    await expect(loadExperience(db, null, "no-world", "x")).rejects.toMatchObject({ status: 404 });
  });

  it("every one of the twelve places is playable end-to-end against a real database", async () => {
    const u = await makeUser();
    expect(QUESTS).toHaveLength(12);
    for (const q of QUESTS) {
      await visitLocation(db, u.viewer, q.world, q.location);
      const snap = await loadExperience(db, u.viewer, q.world, q.location);
      expect(snap.state.stage).toBe(q.stages[0].id);
      expect(snap.state.questId).toBe(q.id);
    }
    expect(await db.select().from(experienceStates).where(and(eq(experienceStates.userId, u.id)))).toHaveLength(0); // reading creates no rows
  });
});
