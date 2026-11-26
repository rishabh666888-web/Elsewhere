# ELSEWHERE 2.0 — Pass 4 progress report (PARTIAL; interrupted by the user)

This is an honest interim state, not the final production-ready deliverable.

## Verified by actually running (Node 22, Postgres 16 local, Chromium via Playwright)
| Check | Result |
|---|---|
| `npm ci` | OK |
| `npm run typecheck` | clean |
| `npm run lint` | 0 errors |
| `npm test` (Vitest) | **134/134 pass** (110 original + 24 new) |
| Fresh-DB run (auto-created `*_test` DB, migrations from scratch + seed) | 134/134 pass |
| `npm run build` | OK |
| Playwright e2e vs production build (`next start`) | 22/22 passed on first run, 2 failed (see below), **both fixed and re-run green**; 5 new audio tests pass |
| `tests/e2e/experience-api.smoke.ts` (HTTP journey: register, play all 3 flagships, reload, logout/login persistence, malformed/forged/out-of-order requests, user isolation, guest tokens) | ALL PASSED |

Caveat: after my last UI edits (scene feathering mask) I re-ran typecheck, lint and Vitest, but did NOT re-run the full Playwright suite.

## Fixes made
1. **Artifact reward bypass (critical)** — `src/server/game.ts` `discoverArtifact` no longer grants quest-gated artifacts on visit. The 12 quest reward artifacts (`QUEST_GATED_ARTIFACTS`, derived server-side from quest defs) are granted only by the server-validated quest completion path; the old endpoint just reports existing ownership (else 403). Free, hidden-location and mystery-reward artifacts are unchanged.
   - New `tests/artifact-gating.test.ts` (24 tests): visit-only denied for all 12; mid-quest denied; completion grants exactly one correct artifact; no duplicates on replay; per-user isolation; hidden-location and mystery-reward paths preserved.
   - Two e2e journey specs and one unit test that relied on the bypass were updated to earn artifacts via the real quest API (`completeQuest` helper / `completeQuestViaApi`). No assertions weakened.
2. **Test DB safety** — `tests/test-db.ts`: default is now port 55432 (matches Docker), DB name must end in `_test` or the suite refuses to run; `resetPlayers` also checks `current_database()`; global setup auto-creates the test DB. Verified: non-test DB refused, unreachable server gives a clear error, fresh DB works. App default `DATABASE_URL` port aligned to 55432.
3. **Homepage** — headline no longer collides with the portal ring (1440px); aperture scaled for 900–1279px so it no longer overlaps copy at 1024px.
4. **Atlas** — static-layer depth (zero per-frame cost): long cast shadows, face gradients, roof edges, per-world structure (Nocturne spires/neon strips + neon pools, Verdant canopy/moss/rooftop gardens, Abyss kelp/silt ripples) and a static instrument frame (corner reticles, rulers, readout). Reality Shift verified visually: a radial transformation wipe.
5. **Gameplay scenes** — at ≥1024px the scene now fits below the HUD cards (objects were hidden under them); edges feathered. Mobile layout unchanged.
6. **Touch targets** — coarse-pointer hit-area padding for in-text links.
7. **New tests** — `tests/e2e/audio-lifecycle.spec.ts` (real AudioContext instrumented: none before consent, one on consent, suspend on mute, reuse on re-enable, survives navigation and reality switching, hidden tab suspends/resumes). No audio bugs were found.

## Verified with no change needed
- Responsive audit: 10 pages x 6 viewports (360, 390, 768, 1024, 1440, 2560): **zero horizontal overflow**.
- Homepage audio consent UI present on first screen; silent path works.
- Persistence across refresh / logout / login (HTTP journey).

## NOT done / BLOCKED (do not treat as complete)
- **Performance benchmark: not completed.** Harness written (`tests/performance-v2.e2e-bench.cjs`) and an original-build baseline was prepared, but the run was interrupted before producing numbers. No before/after metrics exist; nothing is claimed.
- **Production Docker: not implemented.** `docker/start.sh` still runs `npm run dev`. **BLOCKED for runtime verification:** no Docker daemon in this sandbox (CLI only), so no image could be built or started.
- Not done: separate prod compose / multi-stage Dockerfile / healthchecks / env validation; the remaining security audit (existing tests cover creator ownership, drafts, admin, cross-user and CSRF, but I did not extend or re-audit them); screenshots of artifact viewer and evidence board; explicit LOW/BALANCED/HIGH/AUTO mode verification beyond the existing atlas-v2 test; the nine additional locations were exercised via unit/API tests (all 12 quests complete and grant their reward), not visually.
- Final report files requested in the brief (implementation, test-results, performance reports) are not produced; this file is the only report.
- Reminder: Docker was never run by any contributor either.

## Run it
```
cp .env.example .env     # set SESSION_SECRET
docker compose up -d db  # host port 55432
npm ci && npm run db:migrate && npm run db:seed
npm test                 # uses TEST_DATABASE_URL or localhost:55432/elsewhere_test
npm run build && npm start
E2E_BASE_URL=http://localhost:3000 npx playwright test
```
Windows PowerShell: `$env:TEST_DATABASE_URL="postgresql://elsewhere:elsewhere@localhost:55432/elsewhere_test"; npm test`

Screenshots from the running app (software-rendered headless Chromium): `screenshots/pass4/`.
