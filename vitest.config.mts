import { defineConfig } from "vitest/config";
import path from "node:path";
import { resolveTestDatabaseUrl } from "./tests/test-db";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    fileParallelism: false, // tests share one Postgres database
    testTimeout: 30_000,
    env: {
      DATABASE_URL: resolveTestDatabaseUrl(),
      BCRYPT_ROUNDS: "4",
      SESSION_SECRET: "test-secret-test-secret-test-secret-123456",
    },
  },
});
