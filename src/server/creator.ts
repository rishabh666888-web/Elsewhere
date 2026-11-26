import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { DB } from "@/db";
import { locations, worlds } from "@/db/schema";
import { ApiError, forbidden, notFound } from "@/lib/errors";
import { randomBytes } from "node:crypto";
import { slugify } from "@/lib/text";
import type { WorldInput } from "@/lib/validation";
import { evaluateAchievements } from "./achievements";

export type PublishIssue = { field: string; message: string };

/** Pure rule set for what a world needs before it can be published. */
export function publishIssues(w: WorldInput): PublishIssue[] {
  const issues: PublishIssue[] = [];
  if (w.name.length < 3) issues.push({ field: "name", message: "Give the world a name of at least 3 characters." });
  if (w.tagline.length < 5) issues.push({ field: "tagline", message: "Add a tagline of at least 5 characters." });
  if (w.description.length < 40) issues.push({ field: "description", message: "Describe the world in at least 40 characters." });
  if (w.locations.length < 2) issues.push({ field: "locations", message: "Place at least two locations on the map." });
  w.locations.forEach((l, i) => {
    if (l.description.length < 20) issues.push({ field: `locations.${i}.description`, message: `“${l.name}” needs a description of at least 20 characters.` });
  });
  if (w.loreEntries.length < 1) issues.push({ field: "loreEntries", message: "Add at least one lore entry." });
  return issues;
}

async function uniqueWorldSlug(db: DB, name: string, values: Omit<typeof worlds.$inferInsert, "slug">) {
  const base = slugify(name);
  for (let i = 0; i < 6; i++) {
    const slug = i === 0 ? base : `${base}-${randomBytes(2).toString("hex")}`;
    const [row] = await db.insert(worlds).values({ ...values, slug }).onConflictDoNothing({ target: worlds.slug }).returning();
    if (row) return row;
  }
  throw new ApiError(409, "SLUG_CONFLICT", "Could not allocate a unique address for this world. Try a different name.");
}

function locationSlug(name: string, used: Set<string>) {
  const base = slugify(name);
  let s = base, n = 2;
  while (used.has(s)) s = `${base}-${n++}`;
  used.add(s);
  return s;
}

const coordLabel = (x: number, y: number) => `${(y * 0.9).toFixed(3)}° N, ${(x * 1.8).toFixed(3)}° E`;

export async function loadOwnedWorld(db: DB, userId: string, id: string) {
  const [w] = await db.select().from(worlds).where(eq(worlds.id, id));
  if (!w || w.creatorId !== userId) throw notFound("That world does not exist."); // never confirm others' worlds
  const locs = await db.select().from(locations).where(eq(locations.worldId, id)).orderBy(asc(locations.sortOrder));
  return { world: w, locations: locs };
}

export async function listMyWorlds(db: DB, userId: string) {
  return db.select().from(worlds).where(eq(worlds.creatorId, userId)).orderBy(desc(worlds.updatedAt));
}

export async function saveWorld(db: DB, userId: string, id: string | null, input: WorldInput) {
  return db.transaction(async (tx) => {
    let worldId: string;
    if (id === null) {
      const row = await uniqueWorldSlug(tx as unknown as DB, input.name, {
        name: input.name, tagline: input.tagline, description: input.description, atmosphere: input.atmosphere,
        theme: input.theme, palette: input.palette, loreEntries: input.loreEntries, creatorId: userId, status: "DRAFT",
      });
      worldId = row.id;
    } else {
      const [w] = await tx.select().from(worlds).where(eq(worlds.id, id)).for("update");
      if (!w || w.creatorId !== userId) throw notFound("That world does not exist.");
      worldId = w.id;
      await tx.update(worlds).set({
        name: input.name, tagline: input.tagline, description: input.description, atmosphere: input.atmosphere,
        theme: input.theme, palette: input.palette, loreEntries: input.loreEntries, updatedAt: new Date(),
      }).where(eq(worlds.id, worldId));
    }

    const existing = await tx.select().from(locations).where(eq(locations.worldId, worldId));
    const existingById = new Map(existing.map((l) => [l.id, l]));
    const keepIds = new Set(input.locations.map((l) => l.id).filter((x): x is string => !!x && existingById.has(x)));
    const removeIds = existing.filter((l) => !keepIds.has(l.id)).map((l) => l.id);
    if (removeIds.length) await tx.delete(locations).where(and(eq(locations.worldId, worldId), inArray(locations.id, removeIds)));

    const used = new Set(existing.filter((l) => keepIds.has(l.id)).map((l) => l.slug));
    for (const [i, l] of input.locations.entries()) {
      const vals = { name: l.name, description: l.description, x: l.x, y: l.y, coordinates: coordLabel(l.x, l.y), sortOrder: i };
      if (l.id && keepIds.has(l.id)) {
        await tx.update(locations).set(vals).where(eq(locations.id, l.id));
      } else {
        await tx.insert(locations).values({ ...vals, worldId, slug: locationSlug(l.name, used) });
      }
    }

    const [world] = await tx.select().from(worlds).where(eq(worlds.id, worldId));
    const locs = await tx.select().from(locations).where(eq(locations.worldId, worldId)).orderBy(asc(locations.sortOrder));
    return { world, locations: locs };
  });
}

export async function publishWorld(db: DB, userId: string, id: string) {
  const { world, locations: locs } = await loadOwnedWorld(db, userId, id);
  if (world.moderationLocked) throw forbidden("Moderators unpublished this world, so it cannot be published again.");

  const issues = publishIssues({
    name: world.name, tagline: world.tagline, description: world.description,
    atmosphere: world.atmosphere as WorldInput["atmosphere"], theme: world.theme as WorldInput["theme"],
    palette: world.palette, loreEntries: world.loreEntries,
    locations: locs.map((l) => ({ id: l.id, name: l.name, description: l.description, x: l.x, y: l.y })),
  });
  if (issues.length) {
    throw new ApiError(422, "NOT_PUBLISHABLE", "This world is not ready to be published.", Object.fromEntries(issues.map((i) => [i.field, i.message])));
  }
  await db.update(worlds).set({ status: "PUBLISHED", publishedAt: world.publishedAt ?? new Date(), updatedAt: new Date() }).where(eq(worlds.id, id));
  const newAchievements = await evaluateAchievements(db, userId);
  return { slug: world.slug, newAchievements };
}

export async function unpublishWorld(db: DB, userId: string, id: string) {
  const { world } = await loadOwnedWorld(db, userId, id);
  await db.update(worlds).set({ status: "UNPUBLISHED", updatedAt: new Date() }).where(eq(worlds.id, id));
  return { slug: world.slug };
}

export async function deleteWorld(db: DB, userId: string, id: string) {
  await loadOwnedWorld(db, userId, id);
  await db.delete(worlds).where(eq(worlds.id, id));
}
