import { db } from "@/db";
import { handle, ok, readBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { journalSchema } from "@/lib/validation";
import { deleteNote, updateNote } from "@/server/journal";

export const PATCH = handle<{ id: string }>(async (req, { params }) => {
  const u = await requireUser();
  return ok(await updateNote(db, u.id, (await params).id, await readBody(req, journalSchema)));
});

export const DELETE = handle<{ id: string }>(async (_req, { params }) => {
  const u = await requireUser();
  await deleteNote(db, u.id, (await params).id);
  return ok({ deleted: true });
});
