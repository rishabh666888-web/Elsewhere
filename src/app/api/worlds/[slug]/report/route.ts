import { db } from "@/db";
import { handle, ok, readBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { reportSchema } from "@/lib/validation";
import { reportWorld } from "@/server/community";

export const POST = handle<{ slug: string }>(async (req, { params }) => {
  const u = await requireUser();
  rateLimit(`report:${u.id}:${clientIp(req)}`, 10, 60_000);
  const { reason } = await readBody(req, reportSchema);
  return ok(await reportWorld(db, u.id, (await params).slug, reason), 201);
});
