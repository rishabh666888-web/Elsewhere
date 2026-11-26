import { defineConfig, devices } from "@playwright/test";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

/** Use E2E_CHROMIUM_PATH if set; otherwise fall back to any pre-installed Chromium (sandboxes whose browser build differs from this Playwright). */
function chromiumPath(): string | undefined {
  if (process.env.E2E_CHROMIUM_PATH) return process.env.E2E_CHROMIUM_PATH;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? "/opt/pw-browsers";
  if (!existsSync(root)) return undefined;
  const bundled = require("playwright-core").chromium.executablePath() as string;
  if (existsSync(bundled)) return undefined;
  for (const d of readdirSync(root).filter((x) => /^chromium-\d+$/.test(x))) {
    const exe = path.join(root, d, "chrome-linux", "chrome");
    if (existsSync(exe)) return exe;
    const exe64 = path.join(root, d, "chrome-linux64", "chrome");
    if (existsSync(exe64)) return exe64;
  }
  return undefined;
}


export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3100", trace: "retain-on-failure", ...devices["Desktop Chrome"], launchOptions: { executablePath: chromiumPath() } },
  webServer: {
    command: "npx next dev -p 3100",
    url: (process.env.E2E_BASE_URL ?? "http://localhost:3100") + "/login",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
