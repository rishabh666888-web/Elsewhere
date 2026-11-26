import { db } from "@/db";
import { handle, ok, readBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { worldInputSchema } from "@/lib/validation";
import { deleteWorld, loadOwnedWorld, saveWorld } from "@/server/creator";

export const GET = handle<{ id: string }>(async (_req, { params }) => {
  const u = await requireUser();
  return ok(await loadOwnedWorld(db, u.id, (await params).id));
});

export const PUT = handle<{ id: string }>(async (req, { params }) => {
  const u = await requireUser();
  const input = await readBody(req, worldInputSchema);
  return ok(await saveWorld(db, u.id, (await params).id, input));
});

export const DELETE = handle<{ id: string }>(async (_req, { params }) => {
  const u = await requireUser();
  await deleteWorld(db, u.id, (await params).id);
  return ok({ deleted: true });
});
