# ELSEWHERE 2.0 — Test results

Two separate evidence levels are kept apart on purpose.

## A. Last full runtime verification (pass 4, per `PROGRESS_REPORT_PASS4.md`; Node 22, local PostgreSQL 16, Chromium)
| Command | Outcome |
|---|---|
| `npm ci` | OK |
| `npm run typecheck` | clean |
| `npm run lint` | 0 errors |
| `npm test` | 134 / 134 passed (110 original + 24 artifact-gating), 0 failed, 0 skipped |
| `npm test` on a freshly auto-created `*_test` DB (migrations from scratch + seed) | 134 / 134 passed |
| `npm run build` | OK |
| Playwright vs `next start` | first run 22 passed, 2 failed; both fixed (specs relied on the old artifact bypass; they now earn artifacts through the real quest API — no assertion weakened); re-run green; 5 new audio-lifecycle tests pass |
| `tests/e2e/experience-api.smoke.ts` | all passed (register, all 3 flagship quests, reload, logout/login persistence, malformed/forged/out-of-order requests, user isolation, guest tokens) |
Not re-run after pass 4's last UI edit: full Playwright (typecheck, lint, Vitest were re-run).

## B. Pass 5 (this delivery)
Environment: sandbox with Node 22.23.4, **no network, no `node_modules`, no PostgreSQL, no Docker daemon.**

| Check | Result |
|---|---|
| `npm ci`, `typecheck`, `lint`, `npm test`, `npm run build`, Playwright, Docker build/up | **BLOCKED** (environment), *not* failures. Not run. |
| Pure logic of the new security code (`env.ts`, `origin.ts`, `ipFromForwardedFor`) executed under Node 22 `--experimental-strip-types` in a scratch harness | **PASS**: good config accepted; placeholder secret, missing secret, default DB password, malformed URL, bad proxy-hops rejected; spoofed left-most `X-Forwarded-For` ignored; `Origin: null` / garbage -> 403; foreign origin -> 403; `x-forwarded-host` honoured |
| `node --check` on `scripts/migrate.mjs`, `verify-all.mjs`, `verify-prod-docker.mjs`, `performance-v2.e2e-bench.cjs` | syntax OK |
| `docker-compose.yml`, `docker-compose.prod.yml` parsed as YAML | OK (services: dev `db, web`; prod `db, migrate, web, seed, admin`). `docker compose config` itself not run (no Docker) |
| New Vitest file `tests/security-hardening.test.ts` (18 cases) | written; mirrors the scratch harness above; **not run under Vitest** |

Expected after you run it: 134 + 18 = 152 Vitest tests. Unverified TypeScript risk is small but real (not type-checked): `src/lib/origin.ts`, `src/lib/env.ts`, `src/instrumentation.ts`, `src/app/api/health/route.ts`, the edit in `src/lib/api.ts`, `next.config.mjs` (replaced `next.config.ts`).

## C. Commands to run (Windows PowerShell shown; same on macOS/Linux)
```powershell
docker compose up -d db
npm ci
npm run verify -- --e2e        # typecheck, lint, vitest, build, Playwright vs production build -> TEST_RUN_LOG.md
npm run verify:docker          # builds + smoke-tests the production stack
```
Custom test DB: `$env:TEST_DATABASE_URL="postgresql://elsewhere:elsewhere@localhost:55432/elsewhere_test"; npm test` (name must end `_test`, otherwise the suite refuses to run).
Send me any failures and I will fix them.
