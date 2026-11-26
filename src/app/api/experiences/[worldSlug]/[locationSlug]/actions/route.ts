import { z } from "zod";
import { db } from "@/db";
import { handle, ok, readBody } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { runAction } from "@/server/experience";

const body = z.object({
  actionId: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/, "Unknown action."),
  payload: z.unknown().optional().refine((p) => p === undefined || JSON.stringify(p).length <= 2048, "Payload too large."),
  guestToken: z.string().max(4096).optional(),
}).strict();

export const POST = handle<{ worldSlug: string; locationSlug: string }>(async (req, { params }) => {
  const { worldSlug, locationSlug } = await params;
  const u = await getCurrentUser();
  rateLimit(`exp:${u?.id ?? clientIp(req)}`, 120, 60_000);
  const input = await readBody(req, body);
  const result = await runAction(db, u && { id: u.id, role: u.role }, worldSlug, locationSlug, input);
  const { state, event } = result;
  return ok({
    ...result,
    stage: state.stage,
    flags: Object.fromEntries(state.flags.map(flag => [flag, true])),
    inventory: state.inventory.map(item => item.id),
    completed: state.done,
    event: event?.id,
    eventDetail: event,
  });
});
