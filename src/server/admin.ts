import { and, desc, eq } from "drizzle-orm";
import type { DB } from "@/db";
import { users, worldReports, worlds } from "@/db/schema";
import { notFound } from "@/lib/errors";

export async function listReports(db: DB, status: "OPEN" | "DISMISSED" | "ACTIONED" = "OPEN") {
  const reporter = users;
  return db
    .select({
      id: worldReports.id, reason: worldReports.reason, status: worldReports.status, createdAt: worldReports.createdAt,
      worldId: worlds.id, worldSlug: worlds.slug, worldName: worlds.name, worldStatus: worlds.status,
      worldDescription: worlds.description, reporter: reporter.username,
    })
    .from(worldReports)
    .innerJoin(worlds, eq(worlds.id, worldReports.worldId))
    .innerJoin(reporter, eq(reporter.id, worldReports.reporterId))
    .where(eq(worldReports.status, status))
    .orderBy(desc(worldReports.createdAt));
}

export async function resolveReport(db: DB, reportId: string, action: "dismiss" | "unpublish") {
  return db.transaction(async (tx) => {
    const [r] = await tx.select().from(worldReports).where(eq(worldReports.id, reportId));
    if (!r) throw notFound("No such report.");
    if (action === "dismiss") {
      await tx.update(worldReports).set({ status: "DISMISSED" }).where(eq(worldReports.id, reportId));
    } else {
      await tx.update(worlds).set({ status: "UNPUBLISHED", moderationLocked: true, updatedAt: new Date() }).where(eq(worlds.id, r.worldId));
      await tx.update(worldReports).set({ status: "ACTIONED" }).where(and(eq(worldReports.worldId, r.worldId), eq(worldReports.status, "OPEN")));
    }
    return { id: reportId, action };
  });
}
