import { db } from "@/db";
import { handle, ok } from "@/lib/api";
import { clearSessionCookie, currentToken } from "@/lib/auth";
import { destroySession } from "@/lib/auth-core";

export const POST = handle(async () => {
  await destroySession(db, await currentToken());
  await clearSessionCookie();
  return ok({ loggedOut: true });
});
