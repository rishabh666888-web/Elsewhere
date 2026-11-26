import { db, pool } from "../src/db";
import { seedAll } from "../src/seed/run";

async function main() {
  await seedAll(db);
  console.log("ELSEWHERE seeded.");
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => pool.end());
