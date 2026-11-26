import { count, eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { explorationProgress, locations, worlds } from "@/db/schema";
import { demoWorlds } from "@/seed/content";
import { seedAll } from "@/seed/run";
import { saveWorld } from "@/server/creator";
import { visitLocation } from "@/server/game";
import { db, makeUser, validWorld } from "./helpers";

it("preserves moderation, ownership and explorer progress across repeated seeds", async () => {
  const demo = eq(worlds.slug, demoWorlds[0].slug);
  const [before] = await db.select().from(worlds).where(demo);
  expect(before.status).toBe("PUBLISHED");
  const explorer = await makeUser();
  const { world } = await saveWorld(db, explorer.id, null, validWorld());
  await visitLocation(db, explorer.viewer, "nocturne", "last-train-station");
  const progress = () => db.select().from(explorationProgress).where(eq(explorationProgress.userId, explorer.id));
  const draft = () => db.select().from(worlds).where(eq(worlds.id, world.id));
  const counts = () => Promise.all([db.select({ n: count() }).from(worlds), db.select({ n: count() }).from(locations)]);
  const original = await Promise.all([draft(), progress(), counts()]);
  try {
    await db.update(worlds).set({ status: "UNPUBLISHED", moderationLocked: true }).where(demo);
    await seedAll(db);
    await seedAll(db);
    const [after] = await db.select().from(worlds).where(demo);
    expect(after).toMatchObject({ id: before.id, publishedAt: before.publishedAt, status: "UNPUBLISHED", moderationLocked: true });
    expect(await Promise.all([draft(), progress(), counts()])).toEqual(original);
  } finally {
    await db.update(worlds).set({ status: before.status, moderationLocked: before.moderationLocked }).where(demo);
  }
});
