import { db } from "@/db";
import { handle, ok, readBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { worldInputSchema } from "@/lib/validation";
import { listMyWorlds, saveWorld } from "@/server/creator";

export const GET = handle(async () => {
  const u = await requireUser();
  return ok(await listMyWorlds(db, u.id));
});

export const POST = handle(async (req) => {
  const u = await requireUser();
  const input = await readBody(req, worldInputSchema);
  return ok(await saveWorld(db, u.id, null, input), 201);
});
