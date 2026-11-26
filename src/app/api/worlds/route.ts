import { db } from "@/db";
import { handle, ok, readQuery } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { worldListQuerySchema } from "@/lib/validation";
import { listCommunityWorlds } from "@/server/community";

export const GET = handle(async (req) => {
  const q = readQuery(req, worldListQuerySchema);
  const u = await getCurrentUser();
  return ok(await listCommunityWorlds(db, u?.id ?? null, q));
});
