// Run against a fresh project, credentials, image tags and project-scoped volume.
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";

if (spawnSync("docker", ["compose", "version"]).status !== 0) {
  console.error("Docker Compose is unavailable.");
  process.exit(2);
}
const project = "elsewhere-smoke-" + randomBytes(8).toString("hex");
const dir = mkdtempSync(path.join(tmpdir(), project));
const envFile = path.join(dir, "env");
const env = { ...process.env, POSTGRES_USER: "smoke", POSTGRES_DB: "smoke_test",
  POSTGRES_PASSWORD: randomBytes(20).toString("hex"), SESSION_SECRET: randomBytes(32).toString("hex"),
  WEB_BIND: "127.0.0.1", WEB_HOST_PORT: "0", ELSEWHERE_IMAGE_PREFIX: project, TRUSTED_PROXY_HOPS: "0" };
writeFileSync(envFile, "", { mode: 0o600 });
const compose = (args, capture = false) => spawnSync("docker", ["compose", "-p", project, "--env-file", envFile,
  "-f", "docker-compose.prod.yml", ...args], { env, encoding: "utf8", stdio: capture ? "pipe" : "inherit" });
const checks = [];
const check = (name, ok, extra = "") => { checks.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`); };

try {
  for (const args of [["config", "-q"], ["up", "--build", "-d", "--wait"], ["--profile", "seed", "run", "--rm", "--build", "seed"]]) {
    if (compose(args).status !== 0) throw new Error("Compose failed: " + args.join(" "));
    check(args.join(" "), true);
  }
  const binding = compose(["port", "web", "3000"], true).stdout.trim();
  if (!/^127\.0\.0\.1:\d+$/.test(binding)) throw new Error("Unexpected web port binding");
  const base = "http://" + binding;
  const j = async (p, init) => { const r = await fetch(base + p, init); return { r, body: await r.json().catch(() => null) }; };
  const h = await j("/api/health");
  check("GET /api/health -> 200 {status:ok}", h.r.status === 200 && h.body?.status === "ok");
  const home = await fetch(base + "/");
  check("homepage 200", home.status === 200);
  check("security headers present, no X-Powered-By",
    home.headers.get("x-frame-options") === "DENY" && home.headers.get("x-content-type-options") === "nosniff" && !home.headers.get("x-powered-by"));
  const name = "smoke_" + randomBytes(3).toString("hex");
  const creds = { email: `${name}@example.com`, username: name, displayName: "Smoke", password: "correct horse battery" };
  const reg = await fetch(base + "/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(creds) });
  const cookie = (reg.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  check("register creates a session", reg.ok && cookie.includes("elsewhere_session"));
  const sess = await j("/api/auth/session", { headers: { cookie } });
  check("session is authenticated", sess.r.ok && JSON.stringify(sess.body).includes(name));
  const atlas = await fetch(base + "/atlas");
  check("atlas page 200", atlas.status === 200);
  const forged = await fetch(base + "/api/auth/logout", { method: "POST", headers: { origin: "null", cookie } });
  check("Origin: null is rejected with 403", forged.status === 403);
  const gated = await fetch(base + "/api/artifacts/does-not-exist/discover", { method: "POST", headers: { cookie } });
  check("unknown artifact discovery is refused (4xx)", gated.status >= 400 && gated.status < 500);
  // persistence across a web restart
  if (compose(["restart", "web"]).status !== 0) throw new Error("Restart failed");
  for (let i = 0; i < 40; i++) { try { if ((await fetch(base + "/api/health")).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 1500)); }
  const after = await j("/api/auth/session", { headers: { cookie } });
  check("session + account survive a web restart (database persistence)", after.r.ok && JSON.stringify(after.body).includes(name));
} catch (e) {
  check("smoke test ran without exceptions", false, String(e));
}
check("disposable project removed", compose(["down", "--volumes"]).status === 0);
rmSync(dir, { recursive: true, force: true });
const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
