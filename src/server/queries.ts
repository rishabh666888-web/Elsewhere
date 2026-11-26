import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { DB } from "@/db";
import {
  achievements, artifacts, clues, explorationProgress, locationUnlocks, locations, mysteries, userAchievements,
  userArtifacts, userClueDiscoveries, userMysteryProgress, users, worldBookmarks, worldLikes, worlds,
  type LoreEntry, type WorldPalette,
} from "@/db/schema";
import { notFound } from "@/lib/errors";
import { getAccessibleWorld } from "./access";
import { getUserStats } from "./stats";
import type { Viewer } from "./types";
import { listCommunityWorlds } from "./community";

/* ────────────── Shapes sent to clients (never include solutions or undiscovered text) ────────────── */

export type ArtifactSummary = {
  slug: string; designation: string; classification: string; glyph: string; worldSlug: string; isReward: boolean;
  discovered: boolean; discoveredAt: string | null; name: string | null; locationName: string | null; locationSlug: string | null;
};
export type ArtifactDetail = ArtifactSummary & {
  description: string | null; history: string | null; connectedMysteries: { slug: string; title: string }[];
};
export type LocationView = {
  id: string; slug: string; name: string; description: string; coordinates: string; x: number; y: number;
  hidden: boolean; visited: boolean; artifactTotal: number; artifactFound: number;
};
export type MysterySummary = {
  slug: string; title: string; question: string; worldSlug: string; worldName: string; cluesTotal: number;
  cluesFound: number; solved: boolean; attempts: number; started: boolean;
};
export type WorldView = {
  id: string; slug: string; name: string; tagline: string; description: string; atmosphere: string; theme: string;
  palette: WorldPalette; loreEntries: LoreEntry[]; isSystem: boolean; isDemo: boolean; status: string;
  publishedAt: string | null; creator: { username: string; displayName: string } | null;
  locations: LocationView[]; mystery: MysterySummary | null;
  likes: number; bookmarks: number; liked: boolean; bookmarked: boolean; isOwner: boolean;
};

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

/* ────────────── Artifacts ────────────── */

export async function loadArtifactList(db: DB, viewerId: string | null): Promise<ArtifactSummary[]> {
  const rows = await db
    .select({
      a: artifacts, locName: locations.name, locSlug: locations.slug, locHidden: locations.hidden,
      discoveredAt: userArtifacts.discoveredAt,
    })
    .from(artifacts)
    .leftJoin(locations, eq(locations.id, artifacts.locationId))
    .leftJoin(userArtifacts, and(eq(userArtifacts.artifactId, artifacts.id), eq(userArtifacts.userId, viewerId ?? "")))
    .orderBy(asc(artifacts.designation));
  return rows.map(({ a, locName, locSlug, discoveredAt }) => {
    const discovered = !!discoveredAt;
    return {
      slug: a.slug, designation: a.designation, classification: a.classification, glyph: a.glyph,
      worldSlug: a.worldSlug, isReward: a.isReward, discovered, discoveredAt: iso(discoveredAt),
      name: discovered ? a.name : null,
      locationName: discovered ? locName : null, locationSlug: discovered ? locSlug : null,
    };
  });
}

/** `guestPreview` lets signed-out explorers examine a (non-reward) object they reached in the Atlas this session. */
export async function loadArtifactDetail(db: DB, slug: string, viewerId: string | null, guestPreview = false): Promise<ArtifactDetail> {
  const [row] = await db
    .select({ a: artifacts, locName: locations.name, locSlug: locations.slug, discoveredAt: userArtifacts.discoveredAt })
    .from(artifacts)
    .leftJoin(locations, eq(locations.id, artifacts.locationId))
    .leftJoin(userArtifacts, and(eq(userArtifacts.artifactId, artifacts.id), eq(userArtifacts.userId, viewerId ?? "")))
    .where(eq(artifacts.slug, slug));
  if (!row) throw notFound("No such artifact.");
  const { a, locName, locSlug, discoveredAt } = row;
  const reveal = !!discoveredAt || (!viewerId && guestPreview && !a.isReward && !(await isHidden(db, a.locationId)));

  let connected: { slug: string; title: string }[] = [];
  if (reveal) {
    const rel = await db
      .select({ slug: mysteries.slug, title: mysteries.title })
      .from(clues).innerJoin(mysteries, eq(mysteries.id, clues.mysteryId)).where(eq(clues.artifactId, a.id));
    const rewarded = a.mysteryId ? await db.select({ slug: mysteries.slug, title: mysteries.title }).from(mysteries).where(eq(mysteries.id, a.mysteryId)) : [];
    connected = [...rel, ...rewarded];
  }
  return {
    slug: a.slug, designation: a.designation, classification: a.classification, glyph: a.glyph, worldSlug: a.worldSlug,
    isReward: a.isReward, discovered: reveal, discoveredAt: iso(discoveredAt),
    name: reveal ? a.name : null, locationName: reveal ? locName : null, locationSlug: reveal ? locSlug : null,
    description: reveal ? a.description : null, history: reveal ? a.history : null, connectedMysteries: connected,
  };
}

async function isHidden(db: DB, locationId: string | null) {
  if (!locationId) return false;
  const [l] = await db.select({ h: locations.hidden }).from(locations).where(eq(locations.id, locationId));
  return !!l?.h;
}

/* ────────────── Mysteries ────────────── */

export async function loadMysteryList(db: DB, viewerId: string | null): Promise<MysterySummary[]> {
  const ms = await db.select({ m: mysteries, worldSlug: worlds.slug, worldName: worlds.name }).from(mysteries).innerJoin(worlds, eq(worlds.id, mysteries.worldId)).orderBy(asc(worlds.slug));
  const out: MysterySummary[] = [];
  for (const { m, worldSlug, worldName } of ms) out.push(await summarise(db, viewerId, m, worldSlug, worldName));
  const order = ["nocturne", "verdant", "abyss"];
  return out.sort((a, b) => order.indexOf(a.worldSlug) - order.indexOf(b.worldSlug));
}

async function summarise(db: DB, viewerId: string | null, m: typeof mysteries.$inferSelect, worldSlug: string, worldName: string): Promise<MysterySummary> {
  const cl = await db.select({ id: clues.id }).from(clues).where(eq(clues.mysteryId, m.id));
  let found = 0, solved = false, attempts = 0, started = false;
  if (viewerId) {
    const f = cl.length ? await db.select({ id: userClueDiscoveries.id }).from(userClueDiscoveries).where(and(eq(userClueDiscoveries.userId, viewerId), inArray(userClueDiscoveries.clueId, cl.map((c) => c.id)))) : [];
    found = f.length;
    const [p] = await db.select().from(userMysteryProgress).where(and(eq(userMysteryProgress.userId, viewerId), eq(userMysteryProgress.mysteryId, m.id)));
    solved = !!p?.solvedAt; attempts = p?.attempts ?? 0; started = !!p;
  }
  return { slug: m.slug, title: m.title, question: m.question, worldSlug, worldName, cluesTotal: cl.length, cluesFound: found, solved, attempts, started };
}

export type ClueView =
  | { id: string; slug: string; sortOrder: number; discovered: true; title: string; body: string; source: string | null }
  | { id: string; slug: string; sortOrder: number; discovered: false; hint: string };

export type MysteryState = {
  summary: MysterySummary; intro: string; answerOptions: { key: string; label: string }[];
  world: { slug: string; name: string; palette: WorldPalette; atmosphere: string; theme: string };
  clues: ClueView[]; ending: string | null; reward: ArtifactSummary | null;
};

export async function loadMysteryState(db: DB, viewerId: string | null, slug: string): Promise<MysteryState> {
  const [row] = await db.select({ m: mysteries, w: worlds }).from(mysteries).innerJoin(worlds, eq(worlds.id, mysteries.worldId)).where(eq(mysteries.slug, slug));
  if (!row) throw notFound("No such mystery.");
  const { m, w } = row;
  const summary = await summarise(db, viewerId, m, w.slug, w.name);

  const cl = await db
    .select({ c: clues, aName: artifacts.designation, aLoc: sql<string | null>`(select l.name from locations l where l.id = ${artifacts.locationId} and l.hidden = false)`, cLoc: locations.name })
    .from(clues).leftJoin(artifacts, eq(artifacts.id, clues.artifactId)).leftJoin(locations, eq(locations.id, clues.locationId))
    .where(eq(clues.mysteryId, m.id)).orderBy(asc(clues.sortOrder));
  const got = viewerId && cl.length
    ? new Set((await db.select({ id: userClueDiscoveries.clueId }).from(userClueDiscoveries).where(and(eq(userClueDiscoveries.userId, viewerId), inArray(userClueDiscoveries.clueId, cl.map((x) => x.c.id))))).map((r) => r.id))
    : new Set<string>();

  const clueViews: ClueView[] = cl.map(({ c, aName, aLoc, cLoc }) =>
    got.has(c.id)
      ? { id: c.id, slug: c.slug, sortOrder: c.sortOrder, discovered: true, title: c.title, body: c.body, source: aName ?? cLoc ?? null }
      : { id: c.id, slug: c.slug, sortOrder: c.sortOrder, discovered: false, hint: c.artifactId ? `An object lies somewhere near ${aLoc ?? "a place not yet charted"}.` : `Evidence lies at ${cLoc ?? "a place not yet charted"}.` },
  );

  let reward: ArtifactSummary | null = null;
  if (summary.solved && m.rewardArtifactSlug) {
    reward = (await loadArtifactList(db, viewerId)).find((a) => a.slug === m.rewardArtifactSlug) ?? null;
  }
  return {
    summary, intro: m.intro, answerOptions: m.answerOptions,
    world: { slug: w.slug, name: w.name, palette: w.palette, atmosphere: w.atmosphere, theme: w.theme },
    clues: clueViews, ending: summary.solved ? m.ending : null, reward,
  };
}

/* ────────────── Worlds ────────────── */

export async function loadWorldView(db: DB, slug: string, viewer: Viewer): Promise<WorldView | null> {
  const w = await getAccessibleWorld(db, slug, viewer);
  if (!w) return null;
  const vid = viewer?.id ?? null;

  const locs = await db.select().from(locations).where(eq(locations.worldId, w.id)).orderBy(asc(locations.sortOrder));
  const unlocked = vid ? new Set((await db.select({ id: locationUnlocks.locationId }).from(locationUnlocks).where(eq(locationUnlocks.userId, vid))).map((r) => r.id)) : new Set<string>();
  const visited = vid ? new Set((await db.select({ id: explorationProgress.locationId }).from(explorationProgress).where(and(eq(explorationProgress.userId, vid), eq(explorationProgress.worldId, w.id)))).map((r) => r.id)) : new Set<string>();

  const totals = new Map<string, number>();
  const finds = new Map<string, number>();
  if (w.isSystem) {
    const arts = await db.select({ loc: artifacts.locationId, id: artifacts.id }).from(artifacts).where(eq(artifacts.worldSlug, w.slug));
    for (const a of arts) if (a.loc) totals.set(a.loc, (totals.get(a.loc) ?? 0) + 1);
    if (vid && arts.length) {
      const mine = await db.select({ id: userArtifacts.artifactId }).from(userArtifacts).where(and(eq(userArtifacts.userId, vid), inArray(userArtifacts.artifactId, arts.map((a) => a.id))));
      const mineSet = new Set(mine.map((m) => m.id));
      for (const a of arts) if (a.loc && mineSet.has(a.id)) finds.set(a.loc, (finds.get(a.loc) ?? 0) + 1);
    }
  }

  const locationViews: LocationView[] = locs
    .filter((l) => !l.hidden || unlocked.has(l.id))
    .map((l) => ({
      id: l.id, slug: l.slug, name: l.name, description: l.description, coordinates: l.coordinates, x: l.x, y: l.y,
      hidden: l.hidden, visited: visited.has(l.id), artifactTotal: totals.get(l.id) ?? 0, artifactFound: finds.get(l.id) ?? 0,
    }));

  const [m] = w.isSystem ? await db.select().from(mysteries).where(eq(mysteries.worldId, w.id)) : [];
  const mystery = m ? await summarise(db, vid, m, w.slug, w.name) : null;

  let creator: WorldView["creator"] = null;
  if (w.creatorId) {
    const [u] = await db.select({ username: users.username, displayName: users.displayName }).from(users).where(eq(users.id, w.creatorId));
    creator = u ?? null;
  }
  const [lk] = await db.select({ n: sql<number>`count(*)::int` }).from(worldLikes).where(eq(worldLikes.worldId, w.id));
  const [bk] = await db.select({ n: sql<number>`count(*)::int` }).from(worldBookmarks).where(eq(worldBookmarks.worldId, w.id));
  const liked = vid ? (await db.select().from(worldLikes).where(and(eq(worldLikes.worldId, w.id), eq(worldLikes.userId, vid)))).length > 0 : false;
  const bookmarked = vid ? (await db.select().from(worldBookmarks).where(and(eq(worldBookmarks.worldId, w.id), eq(worldBookmarks.userId, vid)))).length > 0 : false;

  return {
    id: w.id, slug: w.slug, name: w.name, tagline: w.tagline, description: w.description, atmosphere: w.atmosphere,
    theme: w.theme, palette: w.palette, loreEntries: w.loreEntries, isSystem: w.isSystem, isDemo: w.isDemo, status: w.status,
    publishedAt: iso(w.publishedAt), creator, locations: locationViews, mystery,
    likes: lk.n, bookmarks: bk.n, liked, bookmarked, isOwner: !!vid && w.creatorId === vid,
  };
}

export async function loadAtlas(db: DB, viewer: Viewer): Promise<WorldView[]> {
  const order = ["nocturne", "verdant", "abyss"];
  const out: WorldView[] = [];
  for (const s of order) {
    const w = await loadWorldView(db, s, viewer);
    if (w) out.push(w);
  }
  return out;
}

export type LocationPage = {
  world: WorldView; location: LocationView; artifacts: ArtifactSummary[];
  clues: { slug: string; discovered: boolean; title: string | null; mysterySlug: string }[];
  neighbours: { slug: string; name: string }[];
};

export async function loadLocationPage(db: DB, worldSlug: string, locationSlug: string, viewer: Viewer): Promise<LocationPage | null> {
  const world = await loadWorldView(db, worldSlug, viewer);
  if (!world) return null;
  const location = world.locations.find((l) => l.slug === locationSlug);
  if (!location) return null;
  const vid = viewer?.id ?? null;

  const all = world.isSystem ? await loadArtifactList(db, vid) : [];
  const rows = await db.select({ slug: artifacts.slug }).from(artifacts).where(eq(artifacts.locationId, location.id));
  const here = new Set(rows.map((r) => r.slug));
  const arts = all.filter((a) => here.has(a.slug)).map((a) => ({ ...a, locationName: location.name, locationSlug: location.slug }));

  const cl = await db
    .select({ c: clues, mSlug: mysteries.slug })
    .from(clues).innerJoin(mysteries, eq(mysteries.id, clues.mysteryId))
    .where(and(eq(clues.locationId, location.id)));
  const got = vid && cl.length ? new Set((await db.select({ id: userClueDiscoveries.clueId }).from(userClueDiscoveries).where(and(eq(userClueDiscoveries.userId, vid), inArray(userClueDiscoveries.clueId, cl.map((c) => c.c.id))))).map((r) => r.id)) : new Set<string>();

  return {
    world, location, artifacts: arts,
    clues: cl.map(({ c, mSlug }) => ({ slug: c.slug, discovered: got.has(c.id), title: got.has(c.id) ? c.title : null, mysterySlug: mSlug })),
    neighbours: world.locations.filter((l) => l.slug !== locationSlug).map((l) => ({ slug: l.slug, name: l.name })),
  };
}

/* ────────────── Journal, profile ────────────── */

export async function loadAchievements(db: DB, userId: string | null) {
  const defs = await db.select().from(achievements).orderBy(asc(achievements.name));
  const mine = userId ? await db.select().from(userAchievements).where(eq(userAchievements.userId, userId)) : [];
  const byId = new Map(mine.map((m) => [m.achievementId, m.unlockedAt]));
  return defs.map((d) => ({ key: d.key, name: d.name, description: d.description, unlockedAt: iso(byId.get(d.id) ?? null) }));
}

export async function loadPublicProfile(db: DB, username: string, viewer: Viewer) {
  const [u] = await db.select().from(users).where(eq(users.username, username.toLowerCase()));
  if (!u) return null;
  const stats = await getUserStats(db, u.id);
  const achieved = (await loadAchievements(db, u.id)).filter((a) => a.unlockedAt);
  const own = await db.select().from(worlds).where(and(eq(worlds.creatorId, u.id), eq(worlds.status, "PUBLISHED"))).orderBy(desc(worlds.publishedAt));
  const cards = (await listCommunityWorlds(db, viewer?.id ?? null, { page: 1, pageSize: 48 })).items.filter((c) => own.some((o) => o.id === c.id));
  return { user: { username: u.username, displayName: u.displayName, bio: u.bio, createdAt: u.createdAt.toISOString(), role: u.role }, stats, achievements: achieved, worlds: cards };
}

export async function loadJournal(db: DB, userId: string) {
  const [stats, achievementsList, arts, mys] = await Promise.all([
    getUserStats(db, userId), loadAchievements(db, userId), loadArtifactList(db, userId), loadMysteryList(db, userId),
  ]);
  const progress = await db
    .select({
      worldSlug: worlds.slug,
      total: sql<number>`count(*) filter (where ${locations.hidden} = false)::int`,
      seen: sql<number>`count(*) filter (where ${explorationProgress.id} is not null)::int`,
    })
    .from(worlds)
    .innerJoin(locations, eq(locations.worldId, worlds.id))
    .leftJoin(explorationProgress, and(eq(explorationProgress.locationId, locations.id), eq(explorationProgress.userId, userId)))
    .where(eq(worlds.isSystem, true)).groupBy(worlds.slug);
  return { stats, achievements: achievementsList, artifacts: arts, mysteries: mys, worldProgress: progress };
}
