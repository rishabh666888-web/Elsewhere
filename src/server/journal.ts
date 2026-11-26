import { and, count, desc, eq } from "drizzle-orm";
import type { DB } from "@/db";
import { journalEntries } from "@/db/schema";
import { notFound } from "@/lib/errors";
import { evaluateAchievements } from "./achievements";

export async function listNotes(db: DB, userId: string, page = 1, pageSize = 20) {
  const [{ n }] = await db.select({ n: count() }).from(journalEntries).where(eq(journalEntries.userId, userId));
  const items = await db.select().from(journalEntries).where(eq(journalEntries.userId, userId))
    .orderBy(desc(journalEntries.createdAt)).limit(pageSize).offset((page - 1) * pageSize);
  return { items, total: n, page, pageSize };
}

export async function createNote(db: DB, userId: string, input: { title: string; body: string }) {
  const [row] = await db.insert(journalEntries).values({ userId, ...input }).returning();
  return { note: row, newAchievements: await evaluateAchievements(db, userId) };
}

export async function updateNote(db: DB, userId: string, id: string, input: { title: string; body: string }) {
  const [row] = await db.update(journalEntries).set({ ...input, updatedAt: new Date() })
    .where(and(eq(journalEntries.id, id), eq(journalEntries.userId, userId))).returning();
  if (!row) throw notFound("No such note.");
  return row;
}

export async function deleteNote(db: DB, userId: string, id: string) {
  const rows = await db.delete(journalEntries).where(and(eq(journalEntries.id, id), eq(journalEntries.userId, userId))).returning({ id: journalEntries.id });
  if (!rows.length) throw notFound("No such note.");
}
