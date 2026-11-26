# ELSEWHERE 2.0 — Final implementation report (pass 5)

## A. Executive summary
Passes 1–4 (see `PROGRESS_REPORT_PASS4.md`) delivered the integrated app, fixed the artifact-reward bypass, made the test database safe, improved the homepage/Atlas/scenes and verified the stack at runtime (typecheck, lint, 134 Vitest tests, build, Playwright all green in pass 4). **Pass 5 closed the remaining engineering gaps:** production Docker, a health endpoint, boot-time environment validation, a focused security hardening pass, a portable benchmark harness, one-command verification scripts and documentation.

**Important limit:** the pass-5 sandbox had no network, `node_modules`, PostgreSQL or Docker, so pass-5 changes are verified only by (a) executing the new pure logic in Node and (b) static review. They are **not** type-checked, linted, built or run under Vitest/Playwright/Docker. That is why this ZIP is named a *release candidate*, not "production ready". Section N lists the commands that complete verification.

## B/C. Issues and resolution matrix
| # | Original issue | Root cause | Files | Fix | Evidence | Status |
|---|---|---|---|---|---|---|
| 1 | Integrated build never verified | no one ran the cycle | — | Pass 4 ran it | Pass-4 runs (see Test Results §A) | Verified in pass 4; **re-run needed after pass 5** |
| 2 | Test DB port mismatch / destructive reset risk | default 5432 vs Docker 55432; no guard | `tests/test-db.ts`, `tests/global-setup.ts`, `src/db/index.ts`, `drizzle.config.ts` | Default 55432, name must end `_test`, auto-create; pass 5 aligned drizzle-kit default to 55432 | Pass-4 runs incl. refusal of non-test DB | Verified (pass 4) |
| 3 | **Artifact reward bypass** | `discoverArtifact` granted quest-gated artifacts on visit | `src/server/game.ts`, `src/features/experience/quests/index.ts` | 12 quest-reward artifacts derived from quest defs; granted only by server-validated completion; discover endpoint only reports ownership else 403 | `tests/artifact-gating.test.ts` (24) + e2e journeys | Fixed, verified (pass 4) |
| 4 | Homepage composition collisions | headline vs ring at 1440; aperture vs copy at 1024 | landing CSS/components | Layout fixes | Screenshots `screenshots/pass4/` | Fixed; screenshot-reviewed |
| 5 | Atlas looked like the original | depth only from colour | `AtlasStage.tsx`, `CityMap.tsx`, `atlas-v2.module.css` | Static (zero per-frame) layers: cast shadows, per-world structure, instrument frame; Reality Shift radial wipe | Screenshots (§K) | Fixed; screenshot-reviewed |
| 6 | Scene objects hidden under HUD ≥1024px | layout | `InteractiveScene.tsx` | Scene fits below HUD; feathered edges | Screenshots | Fixed; **Playwright not re-run after this edit** |
| 7 | Audio lifecycle | unverified | — | Real-AudioContext e2e spec; no bugs found | `audio-lifecycle.spec.ts` green (pass 4) | Verified |
| 8 | Docker ran `npm run dev` for everything | single dev-only Dockerfile/script | `Dockerfile`, `docker-compose.yml`, `docker-compose.prod.yml`, `scripts/migrate.mjs`, `.env.production.example`, `.dockerignore` | Multi-stage Dockerfile (`dev`, `tools`, `runner`); prod stack: `db`(healthy) → `migrate`(one-shot, retries, never destructive) → `web` (`next start`, non-root, healthcheck, no-new-privileges, memory limits); explicit idempotent `seed` and `admin` profiles; DB not published; named persistent volume; required secrets via `${VAR:?}`; configurable ports; dev workflow preserved (`target: dev`) | YAML parses; `node --check migrate.mjs`. **Not built/started** | Implemented, **BLOCKED for runtime verification** |
| 9 | No health check / env validation | — | `src/app/api/health/route.ts`, `src/lib/env.ts`, `src/instrumentation.ts` | `/api/health` (DB `select 1`, 200/503, no internals); production boot fails on missing/short/placeholder `SESSION_SECRET`, bad `DATABASE_URL`, default DB password (strict mode), bad `TRUSTED_PROXY_HOPS` | Logic executed in Node; Vitest cases written | Implemented; **not type-checked/Vitest-run** |
| 10 | Security audit incomplete | — | see §L | 3 real findings fixed (below) | Node execution + tests written | Implemented; unverified under Vitest |
| 11 | Performance not benchmarked on final build | sandbox interrupted | `tests/performance-v2.e2e-bench.cjs` | Harness made portable (had absolute sandbox paths); recorded earlier runs documented | `ELSEWHERE_2_0_PERFORMANCE_REPORT.md` | **BLOCKED / PARTIAL** |
| 12 | Artifact viewer, evidence board, quality-mode, 9 extra-location *browser* checks | not captured | — | Not done in browser. Evidence board/viewer have existing e2e (mystery solve + reward). All 12 quests (3 flagship + 9) complete and grant rewards through the real API in pass-4 tests | pass-4 tests | **Partially verified** (see M) |

## D. Gameplay corrections
Server remains authoritative. Quest-gated artifacts (derived from quest definitions, so they cannot drift) are granted only inside the validated completion path; visiting, mid-quest requests, forged flags, replays and cross-user attempts are refused or idempotent (no duplicate rows). Free, hidden-location and mystery-reward artifacts are unchanged. Guest behaviour is unchanged (in-memory, tokenised).

## E. Homepage / audio
Pass-4 review of the 1440px hero: cinematic aperture portal, display headline, world selector, and a clearly visible "BEST EXPERIENCED WITH SOUND" block with **ENABLE IMMERSIVE AUDIO** and **CONTINUE SILENTLY** on the first screen (`screenshots/pass4/v2-home-hero.png`). The audio e2e spec proved: no AudioContext before consent, exactly one after, suspend on mute, reuse on re-enable, survives navigation and reality switching, suspends/resumes with tab visibility. No second audio engine exists. Not auditioned by a human, and not tested on real mobile browsers.

## F. Atlas / Reality Shift
Per-world identity via structure, not just colour (Nocturne spires + neon pools; Verdant canopy, moss, rooftop gardens; Abyss kelp, silt ripples), all static layers so rendering cost does not rise. Reality Shift is a radial transformation wipe (`screenshots/pass4/shift-mid.png`). Pass-5 review of the Verdant screenshot: strong depth and clear marker labels; the "clues" banner has modest contrast over bright canopy — a candidate for a darker backing, not changed because it could not be re-verified visually.

## G. Performance
See `ELSEWHERE_2_0_PERFORMANCE_REPORT.md`. Recorded earlier software-rendered runs show AUTO is best (desktop 13.7 → 31.3 FPS; mobile-throttled long-task blocking 8146 → 703 ms vs baseline) but **no final-build measurement exists**.

## H. Testing
See `ELSEWHERE_2_0_TEST_RESULTS.md`.

## I. Database
Migrations `0000_init`, `0001_experience_states` (unchanged). Pass 5 adds **no schema change**. Production `migrate` applies pending migrations only. Seed is idempotent upsert of system/demo content (does not touch users, progress or user worlds). Known quirk: seeding re-publishes *demo* worlds (status forced to PUBLISHED), so a moderator-unpublished demo world would reappear after a re-seed; user worlds are unaffected.

## J. Docker
Dev: `docker compose up --build -d` (migrate + seed + `next dev`, ports 3000/55432, override with `WEB_HOST_PORT`/`DB_HOST_PORT`). Prod: README "Production with Docker". Smoke test: `npm run verify:docker` (health, headers, register/session, `Origin: null` → 403, unknown artifact refused, persistence across `web` restart; uses `down` without `-v`). Caveats: session cookies are `Secure` in production so use HTTPS (or localhost); `next build` inside the image has never been exercised (all routes read cookies via the root layout so no build-time DB access is expected, unverified).

## K. Browser verification (evidence)
Real screenshots from the running app (software-rendered headless Chromium) in `screenshots/pass4/`: home hero (1440), 1024 home, 360 mobile home, Atlas (nocturne/verdant/abyss), 390 mobile Atlas, Reality Shift mid-transition, and gameplay for all three flagships. Also `screenshots/before-*` / `final-*` (Atlas before/after). **Missing:** artifact viewer, evidence board, and the nine extra locations — checked by API/unit tests only. Pass-4 responsive audit: 10 pages × 6 viewports (360–2560), zero horizontal overflow.

## L. Security
Reviewed: all 31 pre-existing API routes use the `handle` wrapper; every mutating route except login/register/logout requires `requireUser`/`requireAdmin`; creator routes only load worlds owned by the caller (others get 404); drafts invisible to non-owners (`canViewWorld`); progress only recorded on system/published worlds; no `dangerouslySetInnerHTML`/`innerHTML` anywhere in `src` (user text is rendered as React text); Zod on all bodies, 128 KB body cap; bcrypt, HMAC-hashed session tokens, httpOnly SameSite=Lax Secure cookies; ids are random text (no enumeration or UUID-cast errors); rate limits on auth, quests, solve, unlock, report.
**Fixed in pass 5:**
1. `Origin: null` (sandboxed iframes, `file://`) made `new URL()` throw → unhandled 500. Now 403 (`src/lib/origin.ts`).
2. Rate limiting keyed on the **left-most** `X-Forwarded-For` entry, which any client can forge to evade limits. Now uses the Nth-from-right entry (`TRUSTED_PROXY_HOPS`, default 1).
3. No security headers. Added `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, conservative CSP (`frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`), HSTS in production, `poweredByHeader: false`.
**Residual:** no script-src CSP (Next inline scripts need a nonce setup; recommended future work); in-memory rate limiter is per-instance; no account lockout/email verification; guest tokens and admin flows were reviewed statically, not penetration-tested.

## M. Known limitations (explicit)
Pass-5 code not run under tsc/ESLint/Vitest/Playwright/Docker; no final-build performance numbers or Lighthouse; no screenshots of artifact viewer/evidence board; nine extra locations not browser-tested; LOW/BALANCED/HIGH/AUTO only covered by the existing atlas-v2 spec and old recorded benchmarks; audio never heard by a human; no real-device mobile test; the one-line "clues" banner contrast note above.

## N. Final release assessment
**Release candidate — not yet certified production-ready.** Functionality, persistence, the reward-bypass fix and the earlier verification (pass 4) are solid, and the deployment tooling is in place. Before calling it production-ready run on a machine with Node + Docker: `npm ci && npm run verify -- --e2e` (expect 152 Vitest tests) and `npm run verify:docker`, then `npm run bench -- final 3`. If anything fails, it will be in the small pass-5 surface listed in Test Results §B.
