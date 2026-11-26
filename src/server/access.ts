import { eq } from "drizzle-orm";
import { worlds } from "@/db/schema";
import type { Executor, Viewer } from "./types";

export type WorldRow = typeof worlds.$inferSelect;

/** Draft / unpublished worlds are visible only to their creator and to administrators. */
export function canViewWorld(w: WorldRow, viewer: Viewer): boolean {
  if (w.isSystem || w.status === "PUBLISHED") return true;
  if (!viewer) return false;
  return viewer.role === "ADMIN" || w.creatorId === viewer.id;
}

export async function getAccessibleWorld(db: Executor, slug: string, viewer: Viewer): Promise<WorldRow | null> {
  const [w] = await db.select().from(worlds).where(eq(worlds.slug, slug));
  if (!w || !canViewWorld(w, viewer)) return null; // 404, never 403: do not reveal that a draft exists
  return w;
}

/** Progress is only recorded for built-in or published worlds (no farming through private drafts). */
export const recordsProgress = (w: WorldRow) => w.isSystem || w.status === "PUBLISHED";
