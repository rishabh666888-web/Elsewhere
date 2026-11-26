import { eq, sql } from "drizzle-orm";
import { db, pool } from "@/db";
import { artifacts, clues, locations, mysteries, users, worlds } from "@/db/schema";
import { registerUser } from "@/server/accounts";
import { discoverArtifact, discoverClue, visitLocation } from "@/server/game";
import { loadExperience, runAction } from "@/server/experience";
import { questFor } from "@/features/experience/quests";
import { ANSWERS } from "./quest-answers";
import { saveWorld } from "@/server/creator";
import type { WorldInput } from "@/lib/validation";

export { db, pool };

/** Removes all player data but keeps seeded content (user deletion cascades row by row). */
export async function resetPlayers() {
  const [{ current_database: dbName }] = (await db.execute(sql`select current_database()`)).rows as { current_database: string }[];
  if (!/_test$/.test(dbName)) throw new Error(`resetPlayers refused: "${dbName}" is not a disposable *_test database.`);
  await db.delete(users);
  await db.execute(sql`delete from worlds where is_system = false and is_demo = false`);
}

let counter = 0;
export async function makeUser(name = "explorer") {
  counter++;
  const username = `${name}_${counter}_${Math.random().toString(36).slice(2, 6)}`;
  const r = await registerUser(db, { email: `${username}@example.com`, username, displayName: name, password: "correct horse battery" });
  return { id: r.userId, username, token: r.token, viewer: { id: r.userId, role: "USER" as const } };
}

export async function makeAdmin() {
  const u = await makeUser("admin");
  await db.update(users).set({ role: "ADMIN" }).where(eq(users.id, u.id));
  return { ...u, viewer: { id: u.id, role: "ADMIN" as const } };
}

export const validWorld = (over: Partial<WorldInput> = {}): WorldInput => ({
  name: "Gloamwick Reach",
  tagline: "A harbour that forgets its ships",
  description: "A fogbound harbour where every vessel is replaced overnight by a perfect replica of itself.",
  atmosphere: "SPECTRAL",
  theme: "ruins",
  palette: { bg: "#0a0a14", surface: "#161628", primary: "#9b8ad6", accent: "#7fe7eb", ink: "#f1ede3" },
  loreEntries: [{ title: "The Replacement", body: "Nobody has ever seen a ship being swapped." }],
  locations: [
    { name: "Foghorn Quay", description: "A quay where the foghorn sounds a note nobody has ever heard.", x: 20, y: 40 },
    { name: "The Counting House", description: "Clerks tally ships that left before they were built.", x: 70, y: 60 },
  ],
  ...over,
});

export async function mysteryBySlug(slug: string) {
  const [m] = await db.select().from(mysteries).where(eq(mysteries.slug, slug));
  const cl = await db.select().from(clues).where(eq(clues.mysteryId, m.id));
  return { m, clues: cl.sort((a, b) => a.sortOrder - b.sortOrder) };
}

/** Plays through the legitimate discovery path for one mystery. */
/**
 * Completes a location's quest through the real, server-authoritative action path (visit first, then every action).
 * This is the ONLY way a quest-gated artifact is earned.
 */
export async function completeQuest(userId: string, worldSlug: string, locationSlug: string) {
  const viewer = { id: userId, role: "USER" as const };
  await visitLocation(db, viewer, worldSlug, locationSlug);
  let state = (await loadExperience(db, viewer, worldSlug, locationSlug)).state;
  let last: Awaited<ReturnType<typeof runAction>> | undefined;
  for (let i = 0; i < 60 && !state.done; i++) {
    const a = state.affordances.find((x) => x.verb !== "claim" && !x.done);
    if (!a) throw new Error(`stuck in ${state.questId}:${state.stage}`);
    last = await runAction(db, viewer, worldSlug, locationSlug, { actionId: a.actionId, payload: ANSWERS[locationSlug]?.[a.actionId] });
    state = last.state;
  }
  return last!;
}

export async function gatherEvidence(userId: string, mysterySlug: string) {
  const { clues: cl } = await mysteryBySlug(mysterySlug);
  for (const c of cl) {
    let locId = c.locationId;
    if (c.artifactId) {
      const [a] = await db.select().from(artifacts).where(eq(artifacts.id, c.artifactId));
      locId = a.locationId;
    }
    const [loc] = await db.select().from(locations).where(eq(locations.id, locId!));
    const [w] = await db.select().from(worlds).where(eq(worlds.id, loc.worldId));
    await visitLocation(db, { id: userId, role: "USER" }, w.slug, loc.slug);
    if (c.artifactId) {
      const [a] = await db.select().from(artifacts).where(eq(artifacts.id, c.artifactId));
      if (questFor(w.slug, loc.slug)?.rewardArtifact === a.slug) await completeQuest(userId, w.slug, loc.slug);
      else await discoverArtifact(db, userId, a.slug);
    }
    await discoverClue(db, userId, c.slug);
  }
  return cl;
}

export { createId } from "@/db/id";
export { saveWorld, discoverArtifact, visitLocation, discoverClue };
