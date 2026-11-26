import { and, eq, isNull } from "drizzle-orm";
import type { DB } from "@/db";
import {
  achievements, artifacts, clues, locations, mysteries, worlds,
} from "@/db/schema";
import {
  achievementDefs, demoWorlds, systemArtifacts, systemClues, systemMysteries, systemWorlds,
  type SeedWorld,
} from "./content";

async function upsertWorld(db: DB, w: SeedWorld, locIds: Map<string, string>): Promise<string | undefined> {
  const content = {
    slug: w.slug, name: w.name, tagline: w.tagline, description: w.description,
    atmosphere: w.atmosphere, theme: w.theme, palette: w.palette, loreEntries: w.loreEntries,
  };
  const values = {
    ...content, isSystem: !!w.isSystem, isDemo: !!w.isDemo, status: "PUBLISHED" as const,
    publishedAt: new Date(), creatorId: null,
  };
  const [row] = await db.insert(worlds).values(values).onConflictDoUpdate({
    target: worlds.slug,
    set: content,
    setWhere: and(isNull(worlds.creatorId), eq(worlds.isDemo, !!w.isDemo), eq(worlds.isSystem, !!w.isSystem)),
  }).returning({ id: worlds.id });

  if (!row) return undefined;
  for (const l of w.locations) {
    const lv = {
      worldId: row.id, slug: l.slug, name: l.name, description: l.description,
      coordinates: l.coordinates, x: l.x, y: l.y, hidden: !!l.hidden, sortOrder: l.sortOrder,
    };
    const [lr] = await db.insert(locations).values(lv).onConflictDoUpdate({
      target: [locations.worldId, locations.slug], set: lv,
    }).returning({ id: locations.id });
    locIds.set(l.slug, lr.id);
  }
  return row.id;
}

/** Idempotent: safe to run repeatedly without touching user progress. */
export async function seedAll(db: DB): Promise<void> {
  for (const a of achievementDefs) {
    await db.insert(achievements).values(a).onConflictDoUpdate({ target: achievements.key, set: a });
  }

  const worldIds = new Map<string, string>();
  const locIds = new Map<string, string>(); // system-world location slugs are globally unique
  for (const w of systemWorlds) {
    const id = await upsertWorld(db, w, locIds);
    if (!id) throw new Error(`Reserved system world slug is already owned: ${w.slug}`);
    worldIds.set(w.slug, id);
  }
  for (const w of demoWorlds) await upsertWorld(db, w, new Map());

  const locId = async (slug: string): Promise<string> => {
    const id = locIds.get(slug);
    if (!id) throw new Error(`seed: unknown location ${slug}`);
    return id;
  };

  const mysteryIds = new Map<string, string>();
  for (const m of systemMysteries) {
    const mv = {
      slug: m.slug, worldId: worldIds.get(m.world)!, title: m.title, intro: m.intro, ending: m.ending,
      question: m.question, answerOptions: m.answerOptions, solutionKey: m.solutionKey,
      rewardArtifactSlug: m.rewardArtifactSlug,
    };
    const [row] = await db.insert(mysteries).values(mv).onConflictDoUpdate({ target: mysteries.slug, set: mv }).returning({ id: mysteries.id });
    mysteryIds.set(m.slug, row.id);
  }

  const artifactWorld = new Map<string, string>();
  for (const w of systemWorlds) for (const a of systemArtifacts) {
    if (a.designation.startsWith(`EA-${w.slug[0].toUpperCase()}-`)) artifactWorld.set(a.slug, w.slug);
  }

  const artifactIds = new Map<string, string>();
  for (const a of systemArtifacts) {
    const av = {
      slug: a.slug, designation: a.designation, name: a.name, classification: a.classification,
      description: a.description, history: a.history, glyph: a.glyph,
      worldSlug: artifactWorld.get(a.slug)!,
      locationId: a.location ? await locId(a.location) : null,
      isReward: !!a.isReward,
      mysteryId: a.mystery ? mysteryIds.get(a.mystery)! : null,
    };
    const [row] = await db.insert(artifacts).values(av).onConflictDoUpdate({ target: artifacts.slug, set: av }).returning({ id: artifacts.id });
    artifactIds.set(a.slug, row.id);
  }

  for (const c of systemClues) {
    const cv = {
      slug: c.slug, mysteryId: mysteryIds.get(c.mystery)!, title: c.title, body: c.body, sortOrder: c.sortOrder,
      artifactId: c.artifact ? artifactIds.get(c.artifact)! : null,
      locationId: c.location ? await locId(c.location) : null,
    };
    await db.insert(clues).values(cv).onConflictDoUpdate({ target: clues.slug, set: cv });
  }

  // sanity: every system world has the required content
  for (const w of systemWorlds) {
    const id = worldIds.get(w.slug)!;
    const locs = await db.select().from(locations).where(and(eq(locations.worldId, id), eq(locations.hidden, false)));
    if (locs.length !== 4) throw new Error(`seed: ${w.slug} expected 4 visible locations, got ${locs.length}`);
  }
}
