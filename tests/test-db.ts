/**
 * Single source of truth for the disposable test database.
 *  - Default matches docker-compose's published port (55432), NOT the stock 5432.
 *  - The database name MUST end in "_test": the suite deletes player data, so it refuses anything else.
 */
export const DEFAULT_TEST_DATABASE_URL = "postgresql://elsewhere:elsewhere@localhost:55432/elsewhere_test";

export function resolveTestDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const url = env.TEST_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL;
  assertDisposable(url);
  return url;
}

export function databaseName(url: string): string {
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
}

export function assertDisposable(url: string): void {
  const name = databaseName(url);
  if (!/_test$/.test(name)) {
    throw new Error(`Refusing to run destructive tests against database "${name}". TEST_DATABASE_URL must point at a disposable database whose name ends in "_test".`);
  }
}
