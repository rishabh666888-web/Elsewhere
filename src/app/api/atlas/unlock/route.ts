import { db } from "@/db";
import { handle, ok, readBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { coordinateSchema } from "@/lib/validation";
import { unlockByCoordinates } from "@/server/game";

export const POST = handle(async (req) => {
  const u = await requireUser();
  rateLimit(`unlock:${u.id}`, 20, 60_000);
  const { coordinates } = await readBody(req, coordinateSchema);
  return ok(await unlockByCoordinates(db, u.id, coordinates));
});
