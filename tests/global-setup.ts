import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import path from "node:path";
import { seedAll } from "../src/seed/run";
import * as schema from "../src/db/schema";
import { assertDisposable, databaseName, resolveTestDatabaseUrl } from "./test-db";

/** Creates the disposable test database on first use (never touches any other database), then migrates + seeds it. */
async function ensureDatabase(url: string) {
  assertDisposable(url);
  const admin = new URL(url);
  const name = databaseName(url);
  admin.pathname = "/postgres";
  const pool = new Pool({ connectionString: admin.toString() });
  try {
    const r = await pool.query("select 1 from pg_database where datname = $1", [name]);
    if (!r.rowCount) await pool.query(`create database "${name.replace(/"/g, '""')}"`);
  } finally { await pool.end(); }
}

export default async function setup() {
  const url = resolveTestDatabaseUrl();
  try { await ensureDatabase(url); } catch (e) {
    throw new Error(`Cannot reach the test database server at ${new URL(url).host}. Start it (docker compose up -d db) or set TEST_DATABASE_URL. Cause: ${(e as Error).message}`);
  }
  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool, { schema });
  await migrate(db, { migrationsFolder: path.resolve(__dirname, "../drizzle") });
  await seedAll(db as never);
  await pool.end();
}
