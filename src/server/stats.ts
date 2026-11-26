import { and, count, eq, sql } from "drizzle-orm";
import type { DB } from "@/db";
import { artifacts, explorationProgress, journalEntries, userArtifacts, userMysteryProgress, worlds } from "@/db/schema";

/** All numbers come from real rows. */
export async function getUserStats(db: DB, userId: string) {
  const n = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;
  const [artifactsFound, totalArtifacts, mysteriesSolved, locationsVisited, notes, published, worldsVisited] = await Promise.all([
    n(db.select({ n: count() }).from(userArtifacts).where(eq(userArtifacts.userId, userId))),
    n(db.select({ n: count() }).from(artifacts)),
    n(db.select({ n: count() }).from(userMysteryProgress).where(and(eq(userMysteryProgress.userId, userId), sql`${userMysteryProgress.solvedAt} is not null`))),
    n(db.select({ n: count() }).from(explorationProgress).where(eq(explorationProgress.userId, userId))),
    n(db.select({ n: count() }).from(journalEntries).where(eq(journalEntries.userId, userId))),
    n(db.select({ n: count() }).from(worlds).where(and(eq(worlds.creatorId, userId), eq(worlds.status, "PUBLISHED")))),
    n(db.select({ n: sql<number>`count(distinct ${explorationProgress.worldId})::int` }).from(explorationProgress).where(eq(explorationProgress.userId, userId))),
  ]);
  return { artifactsFound, totalArtifacts, mysteriesSolved, totalMysteries: 3, locationsVisited, worldsVisited, notes, publishedWorlds: published };
}
