# ELSEWHERE 2.0 — SHARED INTEGRATION CONTRACT (MANDATORY FOR ALL THREE CLAUDE ACCOUNTS)

## Source of truth
All three developers MUST start from the **identical, unmodified** `ELSEWHERE_FIXED_DOCKER(1).zip` file. Extract to separate working directories/branches. Do not use a ZIP produced by another developer as your starting point. Do not implement a fresh application. Framework in this ZIP is Next.js 16, React 19, TypeScript, Tailwind CSS 4, Three.js/R3F, GSAP, Motion, Drizzle ORM, PostgreSQL. This is **not** a Prisma project.

Actual seeded worlds/flagships:
- NOCTURNE / `nocturne` / `last-train-station`
- VERDANT / `verdant` / `glass-greenhouse`
- ABYSS / `abyss` / `deep-signal-chamber`

Required roles and scope:
- **Person A — Cinematic Homepage + Sound:** marketing landing, entry journey, home-specific art, sound control/engine.
- **Person B — Exploration + Backend Gameplay:** all world/location interactions, three playable flagships, gameplay persistence and validation.
- **Person C — Atlas + Performance + Artifact/Mystery UX:** Atlas, shared visual rendering performance, responsive polish, artifact/investigation interfaces.

## Strict ownership (no edit outside your boundary)

### Person A owns
- `src/components/landing/**`
- `src/app/page.tsx`, `src/app/enter/page.tsx`
- `src/components/providers/Audio.tsx`
- `src/lib/soundscape.ts`
- `src/components/nav/ObservatoryNav.tsx`
- **NEW** `src/components/homepage-v2/**`, `src/styles/homepage-v2.module.css` (or colocated CSS Modules)
- **NEW** `tests/homepage-v2.*`, `tests/e2e/homepage-v2.spec.ts`

### Person B owns
- `src/components/world/LocationClient.tsx`
- `src/components/scenes/LocationScene.tsx`
- `src/app/worlds/[slug]/locations/[loc]/page.tsx`
- `src/server/game.ts`, **NEW** `src/server/experience.ts`
- **NEW** `src/features/experience/**`, **NEW** `src/components/experience/**`
- **NEW** `src/app/api/experiences/**`
- `src/db/schema.ts`, `drizzle/**`, `src/seed/content.ts`, `src/seed/run.ts`, `scripts/seed.ts`
- Existing artifact/clue/mystery API handlers and server files *only where absolutely essential to enforce puzzle progression*, with an explicit changed-file report.
- **NEW** `tests/experience-v2.*`, `tests/e2e/experience-v2.spec.ts`

### Person C owns
- `src/components/world/AtlasClient.tsx`, `src/components/world/RealitySwitcher.tsx`, `src/components/world/LocationMarker.tsx`
- `src/components/scenes/AtlasStage.tsx`, `src/components/scenes/WorldScene.tsx`, `src/components/scenes/CityMap.tsx`
- `src/components/fx/**`, `src/components/providers/Cursor.tsx`, `src/components/providers/PortalTransition.tsx`
- `src/components/artifacts/**`, `src/components/mystery/**`
- **NEW** `src/lib/performance-v2.ts`, `src/components/performance-v2/**`, `src/styles/atlas-v2.module.css` (or colocated CSS Modules)
- **NEW** `tests/performance-v2.*`, `tests/e2e/atlas-v2.spec.ts`

### INTEGRATION-ONLY: nobody edits these in their independent feature delivery
- `src/app/globals.css`, `src/app/layout.tsx`, `src/components/providers/Providers.tsx`
- `src/lib/store.ts`, `src/lib/realities.ts`, `src/lib/validation.ts`, `src/server/queries.ts`
- `package.json`, `package-lock.json`, `Dockerfile`, `docker-compose.yml`, `.env`, `.env.example`, shared test configuration.
- `src/app/worlds/[slug]/page.tsx` and non-scoped app/route files unless an integration note specifically calls for change.

If any feature depends on editing an integration-only file, **do not silently edit it**. Write an exact patch proposal in `HANDOFF_<PERSON>.md` (file, insertion point, code/diff, why). The integration account will apply those changes. New dependencies should be avoided when possible; if essential, list package names and versions for the integrator.

## Runtime/API integration requirements
1. The shared application must continue to use the existing login/session architecture, `useUser()`, `useApp()`, existing visit/artifact/clue/mystery APIs, `world.slug`, `location.slug`, `world.palette`, and existing typed query data.
2. Do not delete, rename, or change the behavior of existing REST endpoints as a shortcut. Prefer additive APIs and backward-compatible prop changes.
3. Person B adds a **new gameplay API** with:
   - `GET /api/experiences/[worldSlug]/[locationSlug]` returning the authenticated user's validated progression (or a nonpersistent guest view), scene flags, inventory and available actions.
   - `POST /api/experiences/[worldSlug]/[locationSlug]/actions` accepting `{actionId: string, payload?: unknown}` and returning `{stage: string, flags: Record<string, boolean>, inventory: string[], completed: boolean, event?: string, error?: string}` plus additional well-documented safe fields.
   - Server validates each action, required item/clue, puzzle answer, progression order and rewards. Never trust client-supplied flags, rewards, stages or inventory. Do not send puzzle solutions to browsers.
   - No action may grant another user's progress; guards, transaction semantics and idempotent rewards are mandatory.
4. Person B maintains existing artifact and mystery progress, preserving seeded content and existing account permissions. Guest exploration must still work; guest puzzle progress can live in ephemeral local state without granting authenticated rewards.
5. Person A may use the existing `useAudio()` context. Audio remains muted until a user gesture, with one engine instance. Sound/volume UI must work on the first screen and in persistent navigation.
6. Person C may optimize shared scene rendering and helper hooks but **must preserve current public component exports, props and behavior** where A or B import them. Do not remove the existing `WorldScene`, `useParallax`, `PortalTransition`, `ParticleField`, etc. contracts. Provide a documented quality-setting API; the integration account connects it to A and B, if needed.
7. Person C must not edit `LocationClient`, `LocationScene`, DB/schema/seed, or gameplay API. Person B must not edit `AtlasClient`, homepage, audio engine, artifact viewer or evidence board.
8. All styling from individual branches should use colocated CSS modules/utility classes. Avoid global style collisions. Shared global design changes go in a proposed integration patch.
9. Each person may create tests with unique names in their own namespace. No edits to other people's tests or shared harness.
10. No external paid APIs/keys. No secrets in ZIPs. No new self-hosted services unless essential and approved in handoff.

## Acceptance criteria
- **A:** Homepage is a high-end, interactive, scroll-choreographed visual experience with a prominent first-screen sound control; entry and navigation still work; sound muted until consent; mobile/reduced-motion handled.
- **B:** At least three **genuinely playable** flagship journeys (station power/train, greenhouse water/light/growth, signal decode/station reveal), plus upgraded smaller-location interaction variety, persistent server-validated progress, full existing system regression.
- **C:** Atlas reality-shift and transitions look markedly better, artifacts/evidence interactions are more tactile, and measured performance on representative devices improves (production build benchmarks, documented before/after measurements).

## Per-account delivery (MANDATORY)
Return:
1. `ELSEWHERE_PERSON_A.zip` OR `ELSEWHERE_PERSON_B.zip` OR `ELSEWHERE_PERSON_C.zip` containing source changes **only in owned paths** plus requested new files. Prefer a clean patch/diff and branch commit, if supported.
2. `HANDOFF_A.md`, `HANDOFF_B.md`, or `HANDOFF_C.md` containing: file-by-file changed/added list; design/API contract; database changes and migration order (B); new dependencies; integration-only patch requests; exact commands and real test results; existing failures; remaining work; performance metrics (C).
3. At least three screenshots or a short local walkthrough/video capture where tooling permits, especially A's homepage and B's playable scenes.
4. Tests and production build results. If an integration-only change prevents standalone compilation, create an isolated adapter/test harness and clearly identify the compile gap instead of claiming everything passed.
5. No `.env` secrets, `node_modules`, `.next`, videos larger than necessary, or database dumps in a delivery ZIP.

## Integration sequencing
A, B, C work IN PARALLEL from the same base. The integration account takes the same base, applies non-overlapping changed files from A/B/C, applies narrowly documented integration patches, verifies Drizzle migrations, runs typecheck/lint/unit/e2e/build, manually tests flows, and fixes real integration issues. Do NOT unzip one entire branch over another and silently overwrite files. See `04_FINAL_MERGE_AND_QA_PROMPT.md`.
