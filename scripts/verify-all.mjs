// One-command verification gate (cross-platform). Requires PostgreSQL reachable for `npm test`
// (docker compose up -d db  -> host port 55432). Writes TEST_RUN_LOG.md with the real outcome of every step.
// Usage: npm run verify            (typecheck, lint, vitest, build)
//        npm run verify -- --e2e   (also starts `next start` on :3100 and runs Playwright against the production build)
import { spawn, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const withE2e = process.argv.includes("--e2e");
const isWin = process.platform === "win32";
const npm = isWin ? "npm.cmd" : "npm";
const npx = isWin ? "npx.cmd" : "npx";
const results = [];

function step(name, cmd, args, opts = {}) {
  const t = Date.now();
  console.log(`\n=== ${name}: ${cmd} ${args.join(" ")}`);
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: isWin, ...opts });
  const ok = r.status === 0;
  results.push({ name, cmd: `${cmd} ${args.join(" ")}`, ok, seconds: Math.round((Date.now() - t) / 1000) });
  return ok;
}

let ok = true;
ok = step("typecheck", npm, ["run", "typecheck"]) && ok;
ok = step("lint", npm, ["run", "lint"]) && ok;
ok = step("unit+integration", npm, ["test"]) && ok;
const built = step("production build", npm, ["run", "build"]);
ok = built && ok;

if (withE2e && built) {
  const port = "3100";
  const env = { ...process.env, SESSION_SECRET: process.env.SESSION_SECRET ?? "e2e-secret-e2e-secret-e2e-secret-123456", PORT: port };
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], { env, stdio: "inherit" });
  const deadline = Date.now() + 60_000;
  let up = false;
  while (Date.now() < deadline && !up) {
    try { up = (await fetch(`http://127.0.0.1:${port}/api/health`)).ok; } catch { /* not yet */ }
    if (!up) await new Promise((r) => setTimeout(r, 1000));
  }
  if (!up) { results.push({ name: "e2e (server start)", cmd: "next start", ok: false, seconds: 60 }); ok = false; }
  else ok = step("playwright e2e", npx, ["playwright", "test"], { env: { ...env, E2E_BASE_URL: `http://127.0.0.1:${port}` } }) && ok;
  server.kill();
}

const rows = results.map((r) => `| ${r.name} | \`${r.cmd}\` | ${r.ok ? "PASS" : "FAIL"} | ${r.seconds}s |`).join("\n");
writeFileSync("TEST_RUN_LOG.md", `# Local verification run\n\nDate: ${new Date().toISOString()}\nNode: ${process.version} on ${process.platform}\n\n| Step | Command | Result | Time |\n|---|---|---|---|\n${rows}\n`);
console.log(`\n${rows}\n\nWrote TEST_RUN_LOG.md`);
process.exit(ok ? 0 : 1);
