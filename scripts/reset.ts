import { sql } from "drizzle-orm";
import { db, pool } from "../src/db";
import { users } from "../src/db/schema";
import { seedAll } from "../src/seed/run";

/** Removes ALL player data (accounts, progress, user-made worlds) and re-seeds the content. Refuses to run in production. */
async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("db:reset refuses to run with NODE_ENV=production.");
  await db.delete(users);
  await db.execute(sql`delete from worlds where is_system = false and is_demo = false`);
  await seedAll(db);
  console.log("ELSEWHERE reset: player data cleared, content re-seeded.");
}
main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
