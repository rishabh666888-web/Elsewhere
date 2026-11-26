// Production-safe migration runner: applies pending SQL migrations from ./drizzle and nothing else.
// Uses only runtime dependencies (drizzle-orm, pg) so it runs inside the slim production image.
// It never drops, truncates or seeds. Retries while PostgreSQL is still starting.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import path from "node:path";
import { fileURLToPath } from "node:url";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("[migrate] DATABASE_URL is not set.");
  process.exit(1);
}
const folder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../drizzle");
const attempts = Number(process.env.MIGRATE_MAX_ATTEMPTS ?? 30);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (let i = 1; i <= attempts; i++) {
  const pool = new pg.Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 5000 });
  try {
    await pool.query("select 1");
    await migrate(drizzle(pool), { migrationsFolder: folder });
    console.log("[migrate] migrations are up to date.");
    await pool.end();
    process.exit(0);
  } catch (e) {
    await pool.end().catch(() => {});
    const transient = ["ECONNREFUSED", "ENOTFOUND", "ETIMEDOUT", "57P03", "08006", "08001"].includes(e?.code);
    if (!transient || i === attempts) {
      console.error("[migrate] failed:", e?.message ?? e);
      process.exit(1);
    }
    console.log(`[migrate] database not ready (${e.code}); retry ${i}/${attempts}...`);
    await sleep(2000);
  }
}
