import { beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db, resetPlayers, makeUser, gatherEvidence, mysteryBySlug } from "./helpers";
import { artifacts, userArtifacts, userMysteryProgress } from "@/db/schema";
import { discoverArtifact, discoverClue, solveMystery, visitLocation, unlockByCoordinates } from "@/server/game";

beforeEach(resetPlayers);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("discovery rules", () => {
  it("cannot discover an artifact without visiting its location", async () => {
    const u = await makeUser();
    await expect(discoverArtifact(db, u.id, "ticket-to-2391")).rejects.toMatchObject({ status: 403 });
  });

  it("discovers once; repeat discoveries are no-ops (no duplicate rows)", async () => {
    const u = await makeUser();
    await unlockByCoordinates(db, u.id, "03.170° N, 31.700° E"); // seam-key lives in a hidden, non-quest location
    await visitLocation(db, u.viewer, "nocturne", "sub-level-zero");
    const a = await discoverArtifact(db, u.id, "seam-key");
    const b = await discoverArtifact(db, u.id, "seam-key");
    expect(a.isNew).toBe(true);
    expect(b.isNew).toBe(false);
    const rows = await db.select().from(userArtifacts).where(eq(userArtifacts.userId, u.id));
    expect(rows).toHaveLength(1);
    expect(a.newAchievements.map((x) => x.key)).toContain("first-find");
  });

  it("quest-gated artifacts are not granted by visiting (see artifact-gating.test.ts)", async () => {
    const u = await makeUser();
    await visitLocation(db, u.viewer, "nocturne", "last-train-station");
    await expect(discoverArtifact(db, u.id, "ticket-to-2391")).rejects.toMatchObject({ status: 403 });
  });

  it("reward artifacts cannot be self-awarded", async () => {
    const u = await makeUser();
    await expect(discoverArtifact(db, u.id, "folded-dawn")).rejects.toMatchObject({ status: 403 });
  });

  it("clues need their artifact (or location) first", async () => {
    const u = await makeUser();
    await expect(discoverClue(db, u.id, "clue-departure-0317")).rejects.toMatchObject({ status: 403 });
    await expect(discoverClue(db, u.id, "clue-dawn-schedule")).rejects.toMatchObject({ status: 403 });
  });

  it("hidden locations stay hidden until their coordinates are entered", async () => {
    const u = await makeUser();
    await expect(visitLocation(db, u.viewer, "nocturne", "sub-level-zero")).rejects.toMatchObject({ status: 404 });
    await expect(unlockByCoordinates(db, u.id, "10.0 N, 10.0 E")).rejects.toMatchObject({ status: 404 });
    await expect(unlockByCoordinates(db, u.id, "not coordinates")).rejects.toMatchObject({ status: 422 });
    const r = await unlockByCoordinates(db, u.id, "03.170° N, 31.700° E");
    expect(r).toMatchObject({ isNew: true, worldSlug: "nocturne", locationSlug: "sub-level-zero" });
    expect(r.newAchievements.map((a) => a.key)).toContain("seam-walker");
    const again = await unlockByCoordinates(db, u.id, "3.17 N, 31.7 E");
    expect(again.isNew).toBe(false);
    await expect(visitLocation(db, u.viewer, "nocturne", "sub-level-zero")).resolves.toMatchObject({ firstVisit: true });
    // another user cannot ride on this unlock
    const other = await makeUser();
    await expect(visitLocation(db, other.viewer, "nocturne", "sub-level-zero")).rejects.toMatchObject({ status: 404 });
  });
});

describe("mystery solving is verified on the server", () => {
  it("refuses to solve before all evidence is gathered", async () => {
    const u = await makeUser();
    const { clues } = await mysteryBySlug("the-last-sunrise");
    await expect(solveMystery(db, u.id, "the-last-sunrise", { answer: "engine-captured", linkA: clues[0].id, linkB: clues[1].id }))
      .rejects.toMatchObject({ status: 409, code: "EVIDENCE_INCOMPLETE" });
    const [p] = await db.select().from(userMysteryProgress).where(eq(userMysteryProgress.userId, u.id));
    expect(p?.solvedAt ?? null).toBeNull();
  });

  it("rejects wrong theories, counts attempts, throttles, and does not complete", async () => {
    const u = await makeUser();
    const cl = await gatherEvidence(u.id, "the-last-sunrise");
    const wrong = await solveMystery(db, u.id, "the-last-sunrise", { answer: "ash-storm", linkA: cl[0].id, linkB: cl[1].id });
    expect(wrong).toEqual({ correct: false, attempts: 1 });
    await expect(solveMystery(db, u.id, "the-last-sunrise", { answer: "engine-captured", linkA: cl[0].id, linkB: cl[1].id }))
      .rejects.toMatchObject({ status: 429 });
    await wait(3100);
    const wrongLink = await solveMystery(db, u.id, "the-last-sunrise", { answer: "engine-captured", linkA: cl[0].id, linkB: cl[2].id });
    expect(wrongLink.correct).toBe(false);
    const [p] = await db.select().from(userMysteryProgress).where(eq(userMysteryProgress.userId, u.id));
    expect(p.solvedAt).toBeNull();
    expect(p.attempts).toBe(2);
  }, 20_000);

  it("validates malformed theories", async () => {
    const u = await makeUser();
    const cl = await gatherEvidence(u.id, "the-last-sunrise");
    await expect(solveMystery(db, u.id, "the-last-sunrise", { answer: "made-up", linkA: cl[0].id, linkB: cl[1].id })).rejects.toMatchObject({ status: 422 });
    await expect(solveMystery(db, u.id, "the-last-sunrise", { answer: "engine-captured", linkA: cl[0].id, linkB: cl[0].id })).rejects.toMatchObject({ status: 422 });
    await expect(solveMystery(db, u.id, "the-last-sunrise", { answer: "engine-captured", linkA: "nope", linkB: cl[1].id })).rejects.toMatchObject({ status: 422 });
  });

  it("rewards the special artifact exactly once on a correct solution", async () => {
    const u = await makeUser();
    const cl = await gatherEvidence(u.id, "the-last-sunrise");
    const r = await solveMystery(db, u.id, "the-last-sunrise", { answer: "engine-captured", linkA: cl[1].id, linkB: cl[0].id });
    expect(r).toMatchObject({ correct: true, already: false, rewardArtifactSlug: "folded-dawn" });
    if (r.correct) expect(r.newAchievements.map((a) => a.key)).toContain("detective");
    const [reward] = await db.select().from(artifacts).where(eq(artifacts.slug, "folded-dawn"));
    const owned = await db.select().from(userArtifacts).where(and(eq(userArtifacts.userId, u.id), eq(userArtifacts.artifactId, reward.id)));
    expect(owned).toHaveLength(1);
    const again = await solveMystery(db, u.id, "the-last-sunrise", { answer: "engine-captured", linkA: cl[0].id, linkB: cl[1].id });
    expect(again).toMatchObject({ correct: true, already: true });
    const owned2 = await db.select().from(userArtifacts).where(and(eq(userArtifacts.userId, u.id), eq(userArtifacts.artifactId, reward.id)));
    expect(owned2).toHaveLength(1);
  });

  it("concurrent correct submissions yield a single reward and a single completion", async () => {
    const u = await makeUser();
    const cl = await gatherEvidence(u.id, "the-day-everyone-left");
    const theory = { answer: "walked-the-seam", linkA: cl[0].id, linkB: cl[1].id };
    const results = await Promise.all(Array.from({ length: 5 }, () => solveMystery(db, u.id, "the-day-everyone-left", theory)));
    expect(results.every((r) => r.correct)).toBe(true);
    expect(results.filter((r) => r.correct && !r.already)).toHaveLength(1);
    const [reward] = await db.select().from(artifacts).where(eq(artifacts.slug, "departure-seed"));
    expect(await db.select().from(userArtifacts).where(and(eq(userArtifacts.userId, u.id), eq(userArtifacts.artifactId, reward.id)))).toHaveLength(1);
  });

  it("all three mysteries are solvable by the documented solutions", async () => {
    const u = await makeUser();
    const cases: [string, string, number, number][] = [
      ["the-last-sunrise", "engine-captured", 0, 1],
      ["the-day-everyone-left", "walked-the-seam", 0, 1],
      ["the-signal-from-below", "engine-distress", 0, 2],
    ];
    for (const [slug, answer, i, j] of cases) {
      const cl = await gatherEvidence(u.id, slug);
      const r = await solveMystery(db, u.id, slug, { answer, linkA: cl[i].id, linkB: cl[j].id });
      expect(r.correct, slug).toBe(true);
    }
    // finishing all three earns Convergence
    const { evaluateAchievements } = await import("@/server/achievements");
    expect(await evaluateAchievements(db, u.id)).toEqual([]); // already granted during the last solve
  });
});
