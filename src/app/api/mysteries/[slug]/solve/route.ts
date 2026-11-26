import { db } from "@/db";
import { handle, ok, readBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { solveSchema } from "@/lib/validation";
import { solveMystery } from "@/server/game";
import { loadMysteryState } from "@/server/queries";

export const POST = handle<{ slug: string }>(async (req, { params }) => {
  const u = await requireUser();
  rateLimit(`solve:${u.id}:${clientIp(req)}`, 30, 60_000);
  const { slug } = await params;
  const theory = await readBody(req, solveSchema);
  const result = await solveMystery(db, u.id, slug, theory);
  if (!result.correct) return ok(result);
  const state = await loadMysteryState(db, u.id, slug);
  return ok({ ...result, reward: state.reward });
});
