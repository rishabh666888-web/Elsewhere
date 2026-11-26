import bcrypt from "bcryptjs";
import { createHmac, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import type { DB } from "@/db";
import { sessions, users } from "@/db/schema";

export const SESSION_COOKIE = "elsewhere_session";
export const SESSION_DAYS = 30;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET must be set (32+ characters).");
  return "dev-only-insecure-secret-do-not-use-in-production!!";
}

export const hashToken = (token: string) => createHmac("sha256", secret()).update(token).digest("hex");

export const hashPassword = (pw: string) => bcrypt.hash(pw, Number(process.env.BCRYPT_ROUNDS ?? 12));
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

// A fixed hash to compare against when the email is unknown, so timing does not reveal account existence.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);
export const dummyVerify = (pw: string) => bcrypt.compare(pw, DUMMY_HASH);

export async function createSession(db: DB, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(sessions).values({ userId, tokenHash: hashToken(token), expiresAt });
  return { token, expiresAt };
}

export type SessionUser = {
  id: string; email: string; username: string; displayName: string; bio: string;
  role: "USER" | "ADMIN"; createdAt: Date;
};

export async function getUserByToken(db: DB, token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const [row] = await db
    .select({
      id: users.id, email: users.email, username: users.username, displayName: users.displayName,
      bio: users.bio, role: users.role, createdAt: users.createdAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
  return row ?? null;
}

export async function destroySession(db: DB, token: string | undefined) {
  if (!token) return;
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}
