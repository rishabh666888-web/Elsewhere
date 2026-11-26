import { and, eq, ne } from "drizzle-orm";
import type { DB } from "@/db";
import { sessions, users } from "@/db/schema";
import { conflict, ApiError } from "@/lib/errors";
import { createSession, dummyVerify, hashPassword, hashToken, verifyPassword } from "@/lib/auth-core";

type Reg = { email: string; username: string; displayName: string; password: string };

export async function registerUser(db: DB, input: Reg) {
  const passwordHash = await hashPassword(input.password);
  const rows = await db
    .insert(users)
    .values({ email: input.email, username: input.username, displayName: input.displayName, passwordHash })
    .onConflictDoNothing()
    .returning({ id: users.id });
  if (!rows.length) {
    const [byEmail] = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email));
    throw new ApiError(409, "ACCOUNT_EXISTS", "That account already exists.", byEmail
      ? { email: "An explorer with this email already exists." }
      : { username: "That username is taken." });
  }
  const session = await createSession(db, rows[0].id);
  return { userId: rows[0].id, ...session };
}

export async function loginUser(db: DB, input: { email: string; password: string }) {
  const [u] = await db.select().from(users).where(eq(users.email, input.email));
  const valid = u ? await verifyPassword(input.password, u.passwordHash) : (await dummyVerify(input.password), false);
  if (!u || !valid) throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  const session = await createSession(db, u.id);
  return { userId: u.id, ...session };
}

export async function updateProfile(db: DB, userId: string, input: { displayName: string; bio: string }) {
  await db.update(users).set({ displayName: input.displayName, bio: input.bio }).where(eq(users.id, userId));
}

/** Changes password and signs out every other session. */
export async function changePassword(db: DB, userId: string, currentToken: string | undefined, current: string, next: string) {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u || !(await verifyPassword(current, u.passwordHash))) {
    throw new ApiError(422, "VALIDATION", "Some fields need attention.", { currentPassword: "Current password is incorrect." });
  }
  if (current === next) throw conflict("Choose a new password different from the current one.");
  const passwordHash = await hashPassword(next);
  await db.update(users).set({ passwordHash }).where(eq(users.id, userId));
  const keep = currentToken ? hashToken(currentToken) : "";
  await db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.tokenHash, keep)));
}
