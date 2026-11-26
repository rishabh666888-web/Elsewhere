import { db } from "@/db";
import { handle, ok, readBody } from "@/lib/api";
import { currentToken, requireUser } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { passwordChangeSchema } from "@/lib/validation";
import { changePassword } from "@/server/accounts";

export const POST = handle(async (req) => {
  const u = await requireUser();
  rateLimit(`pw:${u.id}:${clientIp(req)}`, 6, 60_000);
  const input = await readBody(req, passwordChangeSchema);
  await changePassword(db, u.id, await currentToken(), input.currentPassword, input.newPassword);
  return ok({ changed: true });
});
