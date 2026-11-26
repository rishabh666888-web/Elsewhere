import { and, count, eq, sql } from "drizzle-orm";
import {
  achievements, artifacts, explorationProgress, journalEntries, locationUnlocks, locations,
  userAchievements, userArtifacts, userMysteryProgress, worlds,
} from "@/db/schema";
import type { Executor } from "./types";

export type UnlockedAchievement = { key: string; name: string; description: string };

/** Recomputes earned achievements from real records. Idempotent; returns only the newly unlocked ones. */
export async function evaluateAchievements(db: Executor, userId: string): Promise<UnlockedAchievement[]> {
  const num = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;

  const visited = await num(db.select({ n: count() }).from(explorationProgress).where(eq(explorationProgress.userId, userId)));
  const found = await num(db.select({ n: count() }).from(userArtifacts).where(eq(userArtifacts.userId, userId)));
  const solved = await num(
    db.select({ n: count() }).from(userMysteryProgress)
      .where(and(eq(userMysteryProgress.userId, userId), sql`${userMysteryProgress.solvedAt} is not null`)),
  );
  const notes = await num(db.select({ n: count() }).from(journalEntries).where(eq(journalEntries.userId, userId)));
  const unlocks = await num(db.select({ n: count() }).from(locationUnlocks).where(eq(locationUnlocks.userId, userId)));
  const published = await num(
    db.select({ n: count() }).from(worlds).where(and(eq(worlds.creatorId, userId), eq(worlds.status, "PUBLISHED"))),
  );
  const totalArtifacts = await num(db.select({ n: count() }).from(artifacts));
  const totalMysteries = await num(db.execute(sql`select count(*)::int as n from mysteries`).then((r) => r.rows as { n: number }[]));

  // Cartographer: all visible locations of one system world visited.
  const perWorld = await db
    .select({
      worldId: locations.worldId,
      total: sql<number>`count(*) filter (where ${locations.hidden} = false)::int`,
      seen: sql<number>`count(*) filter (where ${locations.hidden} = false and ${explorationProgress.id} is not null)::int`,
    })
    .from(locations)
    .innerJoin(worlds, and(eq(worlds.id, locations.worldId), eq(worlds.isSystem, true)))
    .leftJoin(explorationProgress, and(eq(explorationProgress.locationId, locations.id), eq(explorationProgress.userId, userId)))
    .groupBy(locations.worldId);
  const cartographer = perWorld.some((w) => w.total > 0 && w.seen === w.total);

  const earned = new Set<string>();
  if (visited >= 1) earned.add("first-steps");
  if (found >= 1) earned.add("first-find");
  if (cartographer) earned.add("cartographer");
  if (found >= 10) earned.add("archivist");
  if (solved >= 1) earned.add("detective");
  if (totalMysteries > 0 && solved >= totalMysteries) earned.add("convergence");
  if (unlocks >= 1) earned.add("seam-walker");
  if (notes >= 1) earned.add("note-taker");
  if (published >= 1) earned.add("world-builder");
  if (totalArtifacts > 0 && found >= totalArtifacts) earned.add("completionist");

  if (earned.size === 0) return [];
  const defs = await db.select().from(achievements);
  const toInsert = defs.filter((d) => earned.has(d.key));
  const inserted: UnlockedAchievement[] = [];
  for (const d of toInsert) {
    const rows = await db
      .insert(userAchievements)
      .values({ userId, achievementId: d.id })
      .onConflictDoNothing()
      .returning({ id: userAchievements.id });
    if (rows.length) inserted.push({ key: d.key, name: d.name, description: d.description });
  }
  return inserted;
}
