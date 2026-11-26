import { eq } from "drizzle-orm";
import { db, pool } from "../src/db";
import { users } from "../src/db/schema";
import { hashPassword } from "../src/lib/auth-core";

/**
 * Usage:  ADMIN_EMAIL=you@example.com npm run admin:promote            (promote an existing account)
 *         ADMIN_EMAIL=... ADMIN_PASSWORD=... [ADMIN_USERNAME=admin] npm run admin:promote   (create it if missing)
 */
async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) throw new Error("Set ADMIN_EMAIL.");
  const [existing] = await db.select().from(users).where(eq(users.email, email));
  if (existing) {
    await db.update(users).set({ role: "ADMIN" }).where(eq(users.id, existing.id));
    console.log(`Promoted ${email} to ADMIN.`);
    return;
  }
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 8) throw new Error("No such account. Set ADMIN_PASSWORD (8+ chars) to create it.");
  await db.insert(users).values({
    email, username: (process.env.ADMIN_USERNAME ?? "admin").toLowerCase(), displayName: "Registry Admin",
    passwordHash: await hashPassword(password), role: "ADMIN",
  });
  console.log(`Created ADMIN account ${email}.`);
}
main().catch((e) => { console.error(e.message ?? e); process.exitCode = 1; }).finally(() => pool.end());
