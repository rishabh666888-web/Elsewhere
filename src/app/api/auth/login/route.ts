import { db } from "@/db";
import { handle, ok, readBody } from "@/lib/api";
import { setSessionCookie } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";
import { loginUser } from "@/server/accounts";

export const POST = handle(async (req) => {
  const input = await readBody(req, loginSchema);
  rateLimit(`login:${clientIp(req)}:${input.email}`, 8, 60_000);
  const { token, expiresAt, userId } = await loginUser(db, input);
  await setSessionCookie(token, expiresAt);
  return ok({ id: userId });
});
