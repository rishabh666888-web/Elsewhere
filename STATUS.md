# ELSEWHERE — implementation status

Last updated: 2026-11-12 (session 3) — all planned P0 and P1 features are implemented.

## Environment notes
- **Drizzle ORM replaces Prisma** (engine downloads were blocked in the build sandbox; the user approved the switch).
- Postgres 16 ran locally in the sandbox. **`docker-compose.yml` was written but never run** (no Docker daemon in the sandbox).
- TypeScript is pinned to 6.x because `typescript-eslint` does not yet support TS 7.
- The sandbox's pre-installed Chromium build differs from this Playwright version; `playwright.config.ts` auto-falls back to it (override with `E2E_CHROMIUM_PATH`).

## Completed
Landing (portal scene w/ WebGL + SVG fallback, loader once/session, pinned invitation, 3 world panels, live Reality Engine, artifact orbit, creator demo) · /enter (hold-to-enter + button fallback, optional audio) · Atlas (pan/zoom, 3 realities, shift transition, hidden-coordinate terminal) · location scenes + hotspots · discovery reveal · artifact collection + 3D-tilt viewer · mystery archive + evidence board (draggable cards, linking, mobile list mode, cinematic completion + reward) · Journal (7 tabs, field-note CRUD, real stats) · World Creator (draggable markers, palette/atmosphere/scene, lore, preview, draft/publish/unpublish/delete) · Collective (search/filter/sort/load-more/like/bookmark/share/report) · world pages · explorer profiles · settings · admin moderation · auth + guest mode · 404/error/global-error pages.

## Verified (actually run, this session)
- `npm run typecheck` — clean (TS 6.0.3).
- `npm run lint` — 0 errors, 0 warnings.
- `npm test` — 37/37 passing (before the final UI-only changes; re-run at the end of session, see report).
- `npm run build` — succeeds, all 50 routes.
- `npx playwright test` — **11/11 passing**, against both `next dev` and the **production build** (`next start`): guest journey, mystery solve + reward, wrong-theory rejection, creator → publish → Collective → like → unpublish, unpublishable-draft rejection, API auth/CSRF/cross-user checks, solution-not-leaked check, skip link, no horizontal overflow on 6 pages at 390px, reduced motion.
- Screenshots reviewed: Atlas ×3 realities, location scenes, landing sections, Collective.

## Not verified / known limitations
- Docker Compose never executed. No Lighthouse run. No manual screen-reader or real-device testing (mobile = Chromium emulation only). Audio is procedural WebAudio and was never listened to.
- Rate limiting is in-memory (single instance).
- Guest progress is deliberately lost on reload.
- Creator editor has no undo/redo; location art for user worlds reuses a generic scene kind.
- Platform location scene is plainer than the others.


---
Update (pass 5): production Docker, /api/health, boot-time env validation, security hardening and the reports `ELSEWHERE_2_0_FINAL_IMPLEMENTATION_REPORT.md`, `ELSEWHERE_2_0_TEST_RESULTS.md`, `ELSEWHERE_2_0_PERFORMANCE_REPORT.md` were added. Runtime verification of pass-5 changes is pending on a machine with Node deps, PostgreSQL and Docker (see the reports).
