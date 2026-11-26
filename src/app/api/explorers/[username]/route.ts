import { db } from "@/db";
import { handle, ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { notFound } from "@/lib/errors";
import { loadPublicProfile } from "@/server/queries";

export const GET = handle<{ username: string }>(async (_req, { params }) => {
  const u = await getCurrentUser();
  const p = await loadPublicProfile(db, (await params).username, u && { id: u.id, role: u.role });
  if (!p) throw notFound("No such explorer.");
  return ok(p);
});
