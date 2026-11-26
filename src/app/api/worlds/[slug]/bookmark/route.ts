import { db } from "@/db";
import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { setBookmark } from "@/server/community";

export const PUT = handle<{ slug: string }>(async (_req, { params }) => {
  const u = await requireUser();
  return ok(await setBookmark(db, u.id, (await params).slug, true));
});

export const DELETE = handle<{ slug: string }>(async (_req, { params }) => {
  const u = await requireUser();
  return ok(await setBookmark(db, u.id, (await params).slug, false));
});
