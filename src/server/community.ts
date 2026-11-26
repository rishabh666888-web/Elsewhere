import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import type { DB } from "@/db";
import { users, worldBookmarks, worldLikes, worldReports, worlds } from "@/db/schema";
import { ApiError, forbidden, notFound } from "@/lib/errors";
import { escapeLike } from "@/lib/text";
import type { WorldPalette } from "@/db/schema";

export type WorldCard = {
  id: string; slug: string; name: string; tagline: string; description: string; atmosphere: string; theme: string;
  palette: WorldPalette; isDemo: boolean; publishedAt: string | null;
  creator: { username: string; displayName: string } | null;
  likes: number; bookmarks: number; liked: boolean; bookmarked: boolean; locationCount: number;
};

type ListOpts = { q?: string; atmosphere?: string; sort?: "newest" | "popular"; page: number; pageSize: number };

export async function listCommunityWorlds(db: DB, viewerId: string | null, o: ListOpts) {
  const filters = [eq(worlds.isSystem, false), eq(worlds.status, "PUBLISHED")];
  if (o.q) {
    const like = `%${escapeLike(o.q)}%`;
    filters.push(or(ilike(worlds.name, like), ilike(worlds.tagline, like), ilike(worlds.description, like))!);
  }
  if (o.atmosphere) filters.push(eq(worlds.atmosphere, o.atmosphere));
  const where = and(...filters);

  const likes = sql<number>`(select count(*)::int from world_likes wl where wl.world_id = ${worlds.id})`;
  const marks = sql<number>`(select count(*)::int from world_bookmarks wb where wb.world_id = ${worlds.id})`;
  const locCount = sql<number>`(select count(*)::int from locations l where l.world_id = ${worlds.id})`;
  const liked = ifViewer(viewerId, sql`exists(select 1 from world_likes wl where wl.world_id = ${worlds.id} and wl.user_id = ${viewerId})`);
  const bookmarked = ifViewer(viewerId, sql`exists(select 1 from world_bookmarks wb where wb.world_id = ${worlds.id} and wb.user_id = ${viewerId})`);

  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(worlds).where(where);
  const rows = await db
    .select({
      id: worlds.id, slug: worlds.slug, name: worlds.name, tagline: worlds.tagline, description: worlds.description,
      atmosphere: worlds.atmosphere, theme: worlds.theme, palette: worlds.palette, isDemo: worlds.isDemo,
      publishedAt: worlds.publishedAt, username: users.username, displayName: users.displayName,
      likes, bookmarks: marks, liked, bookmarked, locationCount: locCount,
    })
    .from(worlds).leftJoin(users, eq(users.id, worlds.creatorId))
    .where(where)
    .orderBy(...(o.sort === "popular"
      ? [desc(sql`(${likes}) * 2 + (${marks})`), desc(worlds.publishedAt)]
      : [desc(worlds.publishedAt)]))
    .limit(o.pageSize).offset((o.page - 1) * o.pageSize);

  const items: WorldCard[] = rows.map((r) => ({
    id: r.id, slug: r.slug, name: r.name, tagline: r.tagline, description: r.description, atmosphere: r.atmosphere,
    theme: r.theme, palette: r.palette, isDemo: r.isDemo, publishedAt: r.publishedAt?.toISOString() ?? null,
    creator: r.username ? { username: r.username, displayName: r.displayName! } : null,
    likes: r.likes, bookmarks: r.bookmarks, liked: !!r.liked, bookmarked: !!r.bookmarked, locationCount: r.locationCount,
  }));
  return { items, total, page: o.page, pageSize: o.pageSize, hasMore: o.page * o.pageSize < total };
}

function ifViewer(viewerId: string | null, expr: ReturnType<typeof sql>) {
  return viewerId ? expr : sql<boolean>`false`;
}

async function publishedCommunityWorld(db: DB, slug: string) {
  const [w] = await db.select().from(worlds).where(eq(worlds.slug, slug));
  if (!w || w.isSystem || w.status !== "PUBLISHED") throw notFound("That world is not in the Collective.");
  return w;
}

export async function setLike(db: DB, userId: string, slug: string, on: boolean) {
  const w = await publishedCommunityWorld(db, slug);
  if (on) await db.insert(worldLikes).values({ userId, worldId: w.id }).onConflictDoNothing();
  else await db.delete(worldLikes).where(and(eq(worldLikes.userId, userId), eq(worldLikes.worldId, w.id)));
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(worldLikes).where(eq(worldLikes.worldId, w.id));
  return { liked: on, likes: n };
}

export async function setBookmark(db: DB, userId: string, slug: string, on: boolean) {
  const w = await publishedCommunityWorld(db, slug);
  if (on) await db.insert(worldBookmarks).values({ userId, worldId: w.id }).onConflictDoNothing();
  else await db.delete(worldBookmarks).where(and(eq(worldBookmarks.userId, userId), eq(worldBookmarks.worldId, w.id)));
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(worldBookmarks).where(eq(worldBookmarks.worldId, w.id));
  return { bookmarked: on, bookmarks: n };
}

export async function reportWorld(db: DB, userId: string, slug: string, reason: string) {
  const w = await publishedCommunityWorld(db, slug);
  if (w.creatorId === userId) throw forbidden("You cannot report your own world.");
  const rows = await db.insert(worldReports).values({ worldId: w.id, reporterId: userId, reason }).onConflictDoNothing().returning({ id: worldReports.id });
  return { alreadyReported: rows.length === 0 };
}

export async function myBookmarks(db: DB, userId: string) {
  return db
    .select({ slug: worlds.slug, name: worlds.name, tagline: worlds.tagline, atmosphere: worlds.atmosphere, theme: worlds.theme, palette: worlds.palette })
    .from(worldBookmarks).innerJoin(worlds, eq(worlds.id, worldBookmarks.worldId))
    .where(and(eq(worldBookmarks.userId, userId), eq(worlds.status, "PUBLISHED")))
    .orderBy(desc(worldBookmarks.createdAt));
}

export { ApiError };
