import { db } from "@/db";
import { handle, ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { notFound } from "@/lib/errors";
import { loadWorldView } from "@/server/queries";

export const GET = handle<{ slug: string }>(async (_req, { params }) => {
  const { slug } = await params;
  const u = await getCurrentUser();
  const w = await loadWorldView(db, slug, u && { id: u.id, role: u.role });
  if (!w) throw notFound("That world does not exist.");
  return ok(w);
});
