import { db } from "@/db";
import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { publishWorld, unpublishWorld } from "@/server/creator";

export const POST = handle<{ id: string }>(async (_req, { params }) => {
  const u = await requireUser();
  return ok(await publishWorld(db, u.id, (await params).id));
});

export const DELETE = handle<{ id: string }>(async (_req, { params }) => {
  const u = await requireUser();
  return ok(await unpublishWorld(db, u.id, (await params).id));
});
