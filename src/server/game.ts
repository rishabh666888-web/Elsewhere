import { and, eq, inArray } from "drizzle-orm";
import type { DB } from "@/db";
import {
  artifacts, clues, experienceStates, explorationProgress, locationUnlocks, locations, mysteries,
  userArtifacts, userClueDiscoveries, userMysteryProgress, worlds,
} from "@/db/schema";
import { ApiError, conflict, forbidden, notFound, tooMany } from "@/lib/errors";
import { parseCoordinates, sameCoordinates } from "@/lib/coords";
import { evaluateAchievements, type UnlockedAchievement } from "./achievements";
import { getAccessibleWorld, recordsProgress } from "./access";
import type { Viewer } from "./types";
import { questForArtifact } from "@/features/experience/quests";

export async function visitLocation(db: DB, viewer: NonNullable<Viewer>, worldSlug: string, locationSlug: string) {
  const world = await getAccessibleWorld(db, worldSlug, viewer);
  if (!world) throw notFound("That world does not exist.");
  const [loc] = await db.select().from(locations).where(and(eq(locations.worldId, world.id), eq(locations.slug, locationSlug)));
  if (!loc) throw notFound("That location does not exist.");

  if (loc.hidden) {
    const [u] = await db.select({ id: locationUnlocks.id }).from(locationUnlocks)
      .where(and(eq(locationUnlocks.userId, viewer.id), eq(locationUnlocks.locationId, loc.id)));
    if (!u) throw notFound("That location does not exist.");
  }
  if (!recordsProgress(world)) return { firstVisit: false, recorded: false, newAchievements: [] as UnlockedAchievement[] };

  const rows = await db.insert(explorationProgress)
    .values({ userId: viewer.id, worldId: world.id, locationId: loc.id })
    .onConflictDoNothing().returning({ id: explorationProgress.id });
  const newAchievements = rows.length ? await evaluateAchievements(db, viewer.id) : [];
  return { firstVisit: rows.length > 0, recorded: true, newAchievements };
}

export async function discoverArtifact(db: DB, userId: string, artifactSlug: string) {
  const [a] = await db.select().from(artifacts).where(eq(artifacts.slug, artifactSlug));
  if (!a) throw notFound("No such artifact.");
  if (a.isReward || !a.locationId) throw forbidden("This artifact cannot be found by searching.");

  const [visit] = await db.select({ id: explorationProgress.id }).from(explorationProgress)
    .where(and(eq(explorationProgress.userId, userId), eq(explorationProgress.locationId, a.locationId)));
  if (!visit) throw forbidden("You have not been to the place where this lies.");

  // Quest-gated artifacts are never granted here: their only source is the server-validated quest completion
  // (server/experience.ts#runAction → grantRewards). This endpoint merely reports an already-granted ownership.
  const quest = questForArtifact(a.slug);
  if (quest) {
    const [owned] = await db.select({ id: userArtifacts.id }).from(userArtifacts)
      .where(and(eq(userArtifacts.userId, userId), eq(userArtifacts.artifactId, a.id)));
    if (owned) return { isNew: false, slug: a.slug, newAchievements: [] as UnlockedAchievement[] };
    const [done] = await db.select({ completedAt: experienceStates.completedAt }).from(experienceStates)
      .where(and(eq(experienceStates.userId, userId), eq(experienceStates.locationId, a.locationId)));
    throw forbidden(done?.completedAt
      ? "This find has not been recorded yet. Return to the place and examine it."
      : "You have not yet uncovered this. Something here still has to be set right first.");
  }

  const rows = await db.insert(userArtifacts).values({ userId, artifactId: a.id })
    .onConflictDoNothing().returning({ discoveredAt: userArtifacts.discoveredAt });
  const isNew = rows.length > 0;
  const newAchievements = isNew ? await evaluateAchievements(db, userId) : [];
  return { isNew, slug: a.slug, newAchievements };
}

export async function discoverClue(db: DB, userId: string, clueSlug: string) {
  const [c] = await db.select().from(clues).where(eq(clues.slug, clueSlug));
  if (!c) throw notFound("No such clue.");

  if (c.artifactId) {
    const [has] = await db.select({ id: userArtifacts.id }).from(userArtifacts)
      .where(and(eq(userArtifacts.userId, userId), eq(userArtifacts.artifactId, c.artifactId)));
    if (!has) throw forbidden("Find and examine the related artifact first.");
  } else if (c.locationId) {
    const [seen] = await db.select({ id: explorationProgress.id }).from(explorationProgress)
      .where(and(eq(explorationProgress.userId, userId), eq(explorationProgress.locationId, c.locationId)));
    if (!seen) throw forbidden("Visit the place where this evidence lies.");
  } else {
    throw forbidden("This clue cannot be discovered.");
  }

  await db.insert(userMysteryProgress).values({ userId, mysteryId: c.mysteryId }).onConflictDoNothing();
  const rows = await db.insert(userClueDiscoveries).values({ userId, clueId: c.id })
    .onConflictDoNothing().returning({ id: userClueDiscoveries.id });
  return { isNew: rows.length > 0, clue: { id: c.id, slug: c.slug, title: c.title, body: c.body, sortOrder: c.sortOrder } };
}

/** Reveals a hidden location when the player types coordinates found inside artifacts. */
export async function unlockByCoordinates(db: DB, userId: string, coordinateText: string) {
  const target = parseCoordinates(coordinateText);
  if (!target) throw new ApiError(422, "VALIDATION", "Those are not valid coordinates.", { coordinates: "Try a format like 12.345° N, 67.890° W." });

  const hidden = await db
    .select({ id: locations.id, name: locations.name, slug: locations.slug, coordinates: locations.coordinates, worldSlug: worlds.slug })
    .from(locations).innerJoin(worlds, eq(worlds.id, locations.worldId))
    .where(and(eq(locations.hidden, true), eq(worlds.isSystem, true)));
  const match = hidden.find((h) => sameCoordinates(parseCoordinates(h.coordinates), target));
  if (!match) throw notFound("Nothing answers at those coordinates.");

  const rows = await db.insert(locationUnlocks).values({ userId, locationId: match.id }).onConflictDoNothing().returning({ id: locationUnlocks.id });
  const newAchievements = rows.length ? await evaluateAchievements(db, userId) : [];
  return { isNew: rows.length > 0, worldSlug: match.worldSlug, locationSlug: match.slug, name: match.name, newAchievements };
}

export type SolveResult =
  | { correct: true; already: boolean; ending: string; rewardArtifactSlug: string | null; newAchievements: UnlockedAchievement[] }
  | { correct: false; attempts: number };

/**
 * The only place a mystery can be completed. The client never sees solutionKey; it only proposes a
 * theory (two linked clues + a conclusion) and the server checks the evidence, the link and the answer.
 */
export async function solveMystery(
  db: DB, userId: string, mysterySlug: string,
  theory: { answer: string; linkA: string; linkB: string },
): Promise<SolveResult> {
  return db.transaction(async (tx) => {
    const [m] = await tx.select().from(mysteries).where(eq(mysteries.slug, mysterySlug));
    if (!m) throw notFound("No such mystery.");

    await tx.insert(userMysteryProgress).values({ userId, mysteryId: m.id }).onConflictDoNothing();
    const [prog] = await tx.select().from(userMysteryProgress)
      .where(and(eq(userMysteryProgress.userId, userId), eq(userMysteryProgress.mysteryId, m.id)))
      .for("update");

    if (prog.solvedAt) {
      return { correct: true, already: true, ending: m.ending, rewardArtifactSlug: m.rewardArtifactSlug, newAchievements: [] };
    }
    if (prog.lastAttemptAt && Date.now() - prog.lastAttemptAt.getTime() < 3000) throw tooMany("The evidence needs a moment. Try again in a few seconds.");

    const all = await tx.select().from(clues).where(eq(clues.mysteryId, m.id));
    const found = await tx.select({ clueId: userClueDiscoveries.clueId }).from(userClueDiscoveries)
      .where(and(eq(userClueDiscoveries.userId, userId), inArray(userClueDiscoveries.clueId, all.map((c) => c.id))));
    if (found.length < all.length) throw conflict("Gather all of the evidence before presenting a theory.", "EVIDENCE_INCOMPLETE");

    if (!m.answerOptions.some((o) => o.key === theory.answer)) throw new ApiError(422, "VALIDATION", "Choose one of the offered conclusions.", { answer: "Unknown conclusion." });
    const byId = new Map(all.map((c) => [c.id, c]));
    const a = byId.get(theory.linkA);
    const b = byId.get(theory.linkB);
    if (!a || !b || a.id === b.id) throw new ApiError(422, "VALIDATION", "Link two different pieces of evidence.", { link: "Pick two different clues from this investigation." });

    const [pair, answerKey] = m.solutionKey.split("|");
    const want = pair.split("-").map(Number).sort((x, y) => x - y);
    const got = [a.sortOrder, b.sortOrder].sort((x, y) => x - y);
    const correct = got[0] === want[0] && got[1] === want[1] && theory.answer === answerKey;

    const attempts = prog.attempts + 1;
    if (!correct) {
      await tx.update(userMysteryProgress).set({ attempts, lastAttemptAt: new Date() }).where(eq(userMysteryProgress.id, prog.id));
      return { correct: false, attempts };
    }

    await tx.update(userMysteryProgress).set({ attempts, lastAttemptAt: new Date(), solvedAt: new Date() }).where(eq(userMysteryProgress.id, prog.id));
    if (m.rewardArtifactSlug) {
      const [reward] = await tx.select({ id: artifacts.id }).from(artifacts).where(eq(artifacts.slug, m.rewardArtifactSlug));
      if (reward) await tx.insert(userArtifacts).values({ userId, artifactId: reward.id }).onConflictDoNothing();
    }
    const newAchievements = await evaluateAchievements(tx, userId);
    return { correct: true, already: false, ending: m.ending, rewardArtifactSlug: m.rewardArtifactSlug, newAchievements };
  });
}

