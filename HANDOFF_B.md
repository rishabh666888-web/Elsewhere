# HANDOFF_B — Exploration Gameplay + Gameplay Backend (ELSEWHERE 2.0)

Scope note: `00_SHARED_INTEGRATION_CONTRACT.md` was **not** supplied, so ownership boundaries were taken from the Person B prompt alone.
Everything below was built on the extracted original `ELSEWHERE_FIXED_DOCKER.zip` (Next.js + TypeScript + Drizzle + PostgreSQL).

## 1. Status (truthful)

| Item | Status |
|---|---|
| Reusable exploration engine (pure reducer + DB wrapper + guest tokens) | Done, tested |
| NOCTURNE Last Train Station (6 stages → train arrives → ticket) | Done server + client; API-verified end to end |
| VERDANT Glass Greenhouse (6 stages → bloom → passage → specimen) | Done server + client; API-verified end to end |
| ABYSS Deep Signal Chamber (6 stages → decode → structure reveal → cylinder) | Done server + client; API-verified end to end |
| 9 other visible seeded locations | Done: distinct mechanic each, simpler visuals (see §9) |
| 3 hidden locations (Sub-Level Zero, Seam Orchard, Engine Core) | **Unchanged** (original hotspots + coordinate-unlock rules preserved) |
| **In-browser verification** | **NOT DONE** — no browser could be installed (see §8) |

## 2. Files changed / added (all inside the Person B ownership list)

Modified: `src/components/world/LocationClient.tsx`, `src/db/schema.ts` (+1 table), `src/seed/content.ts` (+1 achievement def), `drizzle/meta/_journal.json`.
Added: `drizzle/0001_experience_states.sql`, `drizzle/meta/0001_snapshot.json`, `src/server/experience.ts`, `src/features/experience/**`, `src/components/experience/**`, `src/app/api/experiences/**`, tests `tests/experience-{engine,server,boundary}.test.ts`, `tests/e2e/experience-api.smoke.ts`.
Not touched: `LocationScene.tsx`, `page.tsx`, `game.ts`, `seed/run.ts`, any package/env file, audio/landing/nav/Atlas/WorldScene/FX/artifact viewer/evidence board/globals/Providers.

## 3. Architecture

- `features/experience/engine.ts` — **pure** reducer: `performAction(quest, state, actionId, payload, now)`. No HTTP, no DB. Every transition rule lives here.
- `features/experience/quests/*` — **server-only** quest data (stages, actions, items, puzzle solutions). A test (`experience-boundary`) fails if any client file imports the engine/quests/server module.
- `features/experience/types.ts` — client-safe public contract (no solution fields; test-enforced).
- `server/experience.ts` — transactional wrapper (row lock), rewards, guest tokens.
- Client: `InteractiveScene` (orchestrator), `SceneObject` (hotspots anchored to scene art), `PuzzlePanel` (sequence / assign / dials), `InventoryTray`, `ExplorationHint` + `ProgressTracker`, `InspectionView`, `WorldEventSequence` (skippable), `ObjectMenu`, `useExperience`, `useSceneSound`; scene art: `NocturneStation`, `VerdantGreenhouse`, `AbyssChamber`, `MiniScene`.
- Answers never reach the client: clue text (schematic, plate, board, signal passes) is released by the server only after the legitimate action, stored as flags and re-derived on reload.

## 4. API contract

`GET /api/experiences/[worldSlug]/[locationSlug][?guestToken=…]` → `{ state, persistence: "account"|"guest", guestToken? }`
`POST /api/experiences/[worldSlug]/[locationSlug]/actions` body `{ actionId: string, payload?: unknown, guestToken?: string }` (strict; unknown keys → 422; payload ≤ 2 KB; 120 req/min per user/IP).
Response: `{ state, event?, puzzle?: {ok, feedback, perSlot?}, rewards?: {artifacts, achievements}, guestToken? }`.

`state` (PublicState): `stage, stageIndex, stageCount, objective, flags[], inventory[{id,name,glyph,detail}], completed[], notes[], hints[], hintsRemaining, affordances[{actionId, objectId, verb, label, done, puzzle?, claim?}], links{artifacts, clues, mystery}, done, replayCount`.
Special action ids: `hint` (next tier, finite), `replay` (only after completion).
Errors: 400 unknown action / invalid guest token · 401/403 not visited · 404 no such place (hidden/demo/unknown) · 409 `ACTION_NOT_AVAILABLE` / `ALREADY_DONE` / `NO_MORE_HINTS` · 422 bad payload · 429 throttled.

Per-step guards: every action declares the stages it is valid in plus required flags/items; stage advances only to the *next* stage; completion only via the final action; `completed` can't be written by clients.
Puzzle feedback is positional only (e.g. "2 of 4 breakers are right" + per-slot ok/close/off); per-puzzle cooldown (0.8–1.5 s).
Guests: server-signed (HMAC-SHA256, domain-separated from the session secret) 24 h state token, stateless, **no DB writes, no rewards**.

## 5. Schema / migration

`drizzle/0001_experience_states.sql` — **additive only** (CREATE TABLE + indexes + FKs; nothing altered or dropped). Table `experience_states`: user/world/location FKs (cascade), `schema_version`, `stage`, JSONB `flags/inventory/completed/rewards` (arrays), `counters` (object), `replay_count`, `version`, timestamps. Unique `(user_id, location_id)`; indexes on user and location; CHECK constraints enforce JSON shapes (tested). `sanitizeState()` drops unknown ids on load, giving a defined upgrade/default path.

## 6. Seed changes
`world-changer` achievement added to `achievementDefs` (upserted by the existing idempotent seed). No existing seeded content changed.

## 7. Rewards / integration with existing systems
- Completion grants the location's **existing** artifact (`ticket-to-2391`, `luminous-specimen`, `transmission-cylinder`, and the 9 others) with the same `user_artifacts` insert (`ON CONFLICT DO NOTHING`) inside the action's transaction, then runs the existing `evaluateAchievements`. Replays never re-grant (tested).
- Clues/mystery stay authoritative: scenes expose `claim` affordances that call the **original** `/api/artifacts/*` and `/api/clues/*/discover`. Verified: Nocturne completion makes `clue-departure-0317` discoverable; the Abyss decode step lets `clue-voice-in-noise` be claimed mid-quest.
- No mystery-reward artifact is ever granted by the engine (validated per quest by test).

## 8. Verification actually run (this session)
- Baseline before changes: 37/37 original tests, `tsc` clean, `eslint` clean.
- After: **`npx vitest run` → 8 files, 94 tests passed** (37 original + 57 new: structural validation and a walker proving all 12 quests are completable; Nocturne transition/exploit tests; real-Postgres tests for persistence, reload, throttle, concurrent double-submit, user isolation, guest isolation, token forgery, idempotent rewards, replay, hidden/demo 404; client/server boundary).
- `npx tsc --noEmit` clean · `npx eslint .` clean · `next build` succeeded (new routes registered).
- `tests/e2e/experience-api.smoke.ts` against the running production build: **39/39 PASS** — real HTTP, cookies, registration, logout/login persistence, all 3 flagships played first-interaction → reveal → reward, out-of-order/oversized/smuggled/forged requests rejected, two users isolated, guest token flow, page renders without embedding answers.
- Visual QA: scene art was server-rendered with React, rasterised, and reviewed in 3 states (dark/powered/train; dry/bloom; sealed/revealed).
- **Not run:** any in-browser test. `playwright install` is blocked by the sandbox network allow-list and the system chromium is a snap stub. So real pointer/keyboard/touch interaction, CSS transitions/animations, cutscene timing, layout on real viewports, and screen-reader behaviour are **untested**. The existing `npm run test:e2e` suite was also not run for the same reason.

## 9. Flagship walkthroughs (all verified through the API)
**NOCTURNE** — Inspect the grey panel → search cabinet, take fuse → read noticeboard, take schematic (its pencilled note is the circuit clue) → fit fuse → throw four breakers in the order the schematic describes (feedback "n of 4 breakers are right") → power returns, boards light, door opens → enter control room, read logbook (time from the board, platform from the cabinet, lever last) → set 03:17 / platform 9, throw lever → train slides in → board, inspect seat, take ticket → `ticket-to-2391` granted, evidence/mystery links open.
**VERDANT** — Inspect pump (handle missing) → bench: take handle; chart: take chart → fit handle → set three junction valves from the chart (east / down / west) → water runs → read tuning plate → aim three mirrors (45°, 135°, and the departure bearing 317° known from existing artifacts) → greenhouse blooms, passage opens → enter, listen to the seed pod recording → take specimen → `luminous-specimen`.
**ABYSS** — Read the relay bank and maintenance plate → restart relays (bleed, coil, buffer, bus) → lights/console/sonar come up → play back three noisy passes → reconstruct the clean 6-symbol phrase (per-position majority; hint tiers non-spoiling) → clue `clue-voice-in-noise` claimable → throw transmitter → massive ringed Engine structure revealed outside the window → inspect it, take the answering cylinder → `transmission-cylinder`.

## 10. Known limitations / decisions
1. **Legacy artifact endpoint is unchanged**, so a visited player can still call `POST /api/artifacts/<slug>/discover` and obtain a quest artifact without solving the puzzle. This was deliberate: gating it would break original tests that call `discoverArtifact('ticket-to-2391')` directly. The quest itself (world state, completion, `world-changer`) cannot be skipped. Optional strict-gating patch (breaks those original tests; owner decision): in `discoverArtifact` after the visit check, add `const q = QUESTS.find(q => q.rewardArtifact === a.slug); if (q) { /* require experience_states.completed to contain q.id */ }`.
2. Guest cooldown can be bypassed by replaying an older token; mitigated by the per-IP rate limit (in-process, single node).
3. Overlay shares the base scene's `slice` viewBox: aligned on landscape; on portrait phones side objects can be cropped, so "Look around" (a full list of every available action) is the touch/keyboard/screen-reader path. Overlay has no parallax.
4. Smaller-location visuals are one apparatus + glow + reward glint, not full set-pieces. Sound cues are tiny oscillator blips, only when the user has already enabled sound.
5. Scene state changes use CSS transitions/short keyframes (no per-scene animation loops except gentle flow/sonar/petals) and respect `prefers-reduced-motion`; cutscene captions are skippable.
6. No integration-only patches are required to other owners' files.
