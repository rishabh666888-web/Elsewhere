import { beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db, resetPlayers, makeUser, completeQuest, gatherEvidence } from "./helpers";
import { artifacts, experienceStates, userArtifacts } from "@/db/schema";
import { discoverArtifact, solveMystery, unlockByCoordinates, visitLocation } from "@/server/game";
import { runAction } from "@/server/experience";
import { QUESTS, QUEST_GATED_ARTIFACTS } from "@/features/experience/quests";
import { ANSWERS } from "./quest-answers";

beforeEach(resetPlayers);
const owned = async (userId: string) => (await db.select({ slug: artifacts.slug }).from(userArtifacts).innerJoin(artifacts, eq(artifacts.id, userArtifacts.artifactId)).where(eq(userArtifacts.userId, userId))).map((r) => r.slug);

describe("quest-gated artifacts cannot be obtained by visiting alone", () => {
  for (const q of QUESTS) {
    it(`${q.location}: visit does not award ${q.rewardArtifact}`, async () => {
      const u = await makeUser();
      await visitLocation(db, u.viewer, q.world, q.location);
      await expect(discoverArtifact(db, u.id, q.rewardArtifact)).rejects.toMatchObject({ status: 403 });
      expect(await owned(u.id)).toEqual([]);
    });
  }

  it("gating covers exactly one artifact per quest location (12)", () => {
    expect(QUEST_GATED_ARTIFACTS.size).toBe(12);
  });

  it("partial progress (mid-quest) still does not award the reward", async () => {
    const u = await makeUser();
    await visitLocation(db, u.viewer, "nocturne", "last-train-station");
    await runAction(db, u.viewer, "nocturne", "last-train-station", { actionId: "inspect-panel" });
    await runAction(db, u.viewer, "nocturne", "last-train-station", { actionId: "inspect-cabinet" });
    await runAction(db, u.viewer, "nocturne", "last-train-station", { actionId: "take-fuse" });
    await expect(discoverArtifact(db, u.id, "ticket-to-2391")).rejects.toMatchObject({ status: 403 });
    expect(await owned(u.id)).toEqual([]);
  });

  it("completing the quest grants exactly the right artifact once; the old endpoint then reports it as already owned", async () => {
    const u = await makeUser();
    const end = await completeQuest(u.id, "nocturne", "last-train-station");
    expect(end.rewards?.artifacts).toEqual([{ slug: "ticket-to-2391", isNew: true }]);
    expect(await owned(u.id)).toEqual(["ticket-to-2391"]);
    await expect(discoverArtifact(db, u.id, "ticket-to-2391")).resolves.toMatchObject({ isNew: false });
    expect(await owned(u.id)).toEqual(["ticket-to-2391"]);
  });

  it("every one of the 12 quests, completed legitimately, grants its own artifact (no cross-grants)", async () => {
    for (const q of QUESTS) {
      const u = await makeUser();
      await completeQuest(u.id, q.world, q.location);
      expect(await owned(u.id), q.id).toEqual([q.rewardArtifact]);
    }
  });

  it("replaying or re-sending the final action cannot duplicate rewards", async () => {
    const u = await makeUser();
    await completeQuest(u.id, "nocturne", "last-train-station");
    await runAction(db, u.viewer, "nocturne", "last-train-station", { actionId: "replay" });
    await expect(runAction(db, u.viewer, "nocturne", "last-train-station", { actionId: "take-ticket" })).rejects.toMatchObject({ status: 409 });
    expect(await owned(u.id)).toEqual(["ticket-to-2391"]);
    const rows = await db.select().from(userArtifacts).where(eq(userArtifacts.userId, u.id));
    expect(rows).toHaveLength(1);
  });

  it("progression is per user: another user's completion grants nothing to me", async () => {
    const a = await makeUser(), b = await makeUser();
    await completeQuest(a.id, "verdant", "glass-greenhouse");
    await visitLocation(db, b.viewer, "verdant", "glass-greenhouse");
    await expect(discoverArtifact(db, b.id, "luminous-specimen")).rejects.toMatchObject({ status: 403 });
    expect(await owned(b.id)).toEqual([]);
    expect(await db.select().from(experienceStates).where(and(eq(experienceStates.userId, b.id)))).toHaveLength(0);
  });

  it("forged completion in the database layer is not trusted: no state row means no reward", async () => {
    const u = await makeUser();
    await visitLocation(db, u.viewer, "abyss", "deep-signal-chamber");
    await expect(discoverArtifact(db, u.id, "transmission-cylinder")).rejects.toMatchObject({ status: 403 });
  });
});

describe("non-gated discovery paths are preserved", () => {
  it("hidden-location artifacts are still found by coordinates + visit", async () => {
    const u = await makeUser();
    await unlockByCoordinates(db, u.id, "03.170° N, 31.700° E");
    await visitLocation(db, u.viewer, "nocturne", "sub-level-zero");
    await expect(discoverArtifact(db, u.id, "seam-key")).resolves.toMatchObject({ isNew: true });
    await expect(discoverArtifact(db, u.id, "seam-key")).resolves.toMatchObject({ isNew: false });
    expect(await owned(u.id)).toEqual(["seam-key"]);
  });

  it("hidden artifacts remain unreachable without the unlock", async () => {
    const u = await makeUser();
    await expect(discoverArtifact(db, u.id, "seam-key")).rejects.toMatchObject({ status: 403 });
  });

  it("mystery reward artifacts remain solve-only and still arrive on a correct solution", async () => {
    const u = await makeUser();
    await expect(discoverArtifact(db, u.id, "folded-dawn")).rejects.toMatchObject({ status: 403 });
    const cl = await gatherEvidence(u.id, "the-last-sunrise");
    const r = await solveMystery(db, u.id, "the-last-sunrise", { answer: "engine-captured", linkA: cl[0].id, linkB: cl[1].id });
    expect(r).toMatchObject({ correct: true, rewardArtifactSlug: "folded-dawn" });
    expect(await owned(u.id)).toContain("folded-dawn");
  });

  it("answers table covers every quest (guards the test helper itself)", () => {
    for (const q of QUESTS) expect(ANSWERS[q.location] ?? {}, q.location).toBeDefined();
  });
});
