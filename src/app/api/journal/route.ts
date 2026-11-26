import { db } from "@/db";
import { handle, ok, readBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { journalSchema } from "@/lib/validation";
import { createNote, listNotes } from "@/server/journal";

export const GET = handle(async (req) => {
  const u = await requireUser();
  const sp = new URL(req.url).searchParams;
  const page = Math.max(1, Math.min(500, Number(sp.get("page") ?? 1) || 1));
  return ok(await listNotes(db, u.id, page));
});

export const POST = handle(async (req) => {
  const u = await requireUser();
  return ok(await createNote(db, u.id, await readBody(req, journalSchema)), 201);
});
