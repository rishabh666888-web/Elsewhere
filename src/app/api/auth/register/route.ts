import { db } from "@/db";
import { handle, ok, readBody } from "@/lib/api";
import { setSessionCookie } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validation";
import { registerUser } from "@/server/accounts";

export const POST = handle(async (req) => {
  rateLimit(`register:${clientIp(req)}`, 10, 60_000);
  const input = await readBody(req, registerSchema);
  const { token, expiresAt, userId } = await registerUser(db, input);
  await setSessionCookie(token, expiresAt);
  return ok({ id: userId, username: input.username }, 201);
});
