import { db } from "@/db";
import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { visitLocation } from "@/server/game";

export const POST = handle<{ slug: string; loc: string }>(async (_req, { params }) => {
  const u = await requireUser();
  const { slug, loc } = await params;
  return ok(await visitLocation(db, { id: u.id, role: u.role }, slug, loc));
});
