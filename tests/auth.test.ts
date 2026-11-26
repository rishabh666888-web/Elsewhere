import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db, resetPlayers, makeUser } from "./helpers";
import { sessions, users } from "@/db/schema";
import { changePassword, loginUser, registerUser } from "@/server/accounts";
import { destroySession, getUserByToken } from "@/lib/auth-core";
import { registerSchema, loginSchema } from "@/lib/validation";

beforeEach(resetPlayers);

describe("authentication", () => {
  it("hashes passwords and never stores plaintext", async () => {
    const u = await makeUser("alice");
    const [row] = await db.select().from(users).where(eq(users.id, u.id));
    expect(row.passwordHash).not.toContain("correct horse");
    expect(row.passwordHash.startsWith("$2")).toBe(true);
  });

  it("registers, authenticates a session token and logs out", async () => {
    const u = await makeUser("bob");
    const me = await getUserByToken(db, u.token);
    expect(me?.id).toBe(u.id);
    await destroySession(db, u.token);
    expect(await getUserByToken(db, u.token)).toBeNull();
  });

  it("stores only a hash of the session token", async () => {
    const u = await makeUser("carol");
    const rows = await db.select().from(sessions).where(eq(sessions.userId, u.id));
    expect(rows[0].tokenHash).not.toBe(u.token);
  });

  it("rejects expired sessions", async () => {
    const u = await makeUser("dave");
    await db.update(sessions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(sessions.userId, u.id));
    expect(await getUserByToken(db, u.token)).toBeNull();
  });

  it("rejects duplicate email and username with field-level messages", async () => {
    const u = await makeUser("erin");
    const [row] = await db.select().from(users).where(eq(users.id, u.id));
    await expect(registerUser(db, { email: row.email, username: "someoneelse", displayName: "x", password: "longenough1" }))
      .rejects.toMatchObject({ status: 409, details: { email: expect.any(String) } });
    await expect(registerUser(db, { email: "new@example.com", username: row.username, displayName: "x", password: "longenough1" }))
      .rejects.toMatchObject({ status: 409, details: { username: expect.any(String) } });
  });

  it("logs in with correct credentials only", async () => {
    const u = await makeUser("frank");
    const [row] = await db.select().from(users).where(eq(users.id, u.id));
    const ok = await loginUser(db, { email: row.email, password: "correct horse battery" });
    expect(ok.userId).toBe(u.id);
    await expect(loginUser(db, { email: row.email, password: "wrong password!" })).rejects.toMatchObject({ status: 401 });
    await expect(loginUser(db, { email: "nobody@example.com", password: "whatever12" })).rejects.toMatchObject({ status: 401 });
  });

  it("changing the password invalidates other sessions but keeps the current one", async () => {
    const u = await makeUser("gina");
    const [row] = await db.select().from(users).where(eq(users.id, u.id));
    const other = await loginUser(db, { email: row.email, password: "correct horse battery" });
    await changePassword(db, u.id, u.token, "correct horse battery", "a brand new passphrase");
    expect(await getUserByToken(db, u.token)).not.toBeNull();
    expect(await getUserByToken(db, other.token)).toBeNull();
    await expect(changePassword(db, u.id, u.token, "bad current", "another passphrase")).rejects.toMatchObject({ status: 422 });
  });

  it("validates input shapes", () => {
    expect(registerSchema.safeParse({ email: "nope", username: "ab", displayName: "", password: "short" }).success).toBe(false);
    expect(registerSchema.safeParse({ email: "A@B.io", username: "Valid_Name", displayName: "A", password: "longenough1" })).toMatchObject({ success: true });
    expect(loginSchema.safeParse({ email: "a@b.io", password: "" }).success).toBe(false);
  });
});
