import { db } from "@/db";
import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { discoverArtifact } from "@/server/game";

export const POST = handle<{ slug: string }>(async (_req, { params }) => {
  const u = await requireUser();
  return ok(await discoverArtifact(db, u.id, (await params).slug));
});
