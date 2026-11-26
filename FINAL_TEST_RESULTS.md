# Release verification
## Environment and commands
Linux, Node 24.22.1, PostgreSQL 16.2 on a disposable loopback port, Chromium headless shell 153. The test database name ends in _test. The E2E server bound to loopback.
- npm ci installed 508 packages from the supplied lockfile.
- npm test on the uploaded candidate collected and passed 152 tests.
- npm run verify -- --e2e on the revised sources ran typecheck, lint, Vitest, production build and Playwright.
- Updated Vitest result: 153 collected, 153 passed, 0 failed, 0 skipped.
- Final browser suite: 29 passed. An earlier run passed 28/29 and exposed Escape failing to skip a shift from the dial. Assertions and timing limits were retained.

| Step | Command | Result | Elapsed |
|---|---|---|---|
| typecheck | `npm run typecheck` | PASS | 11s |
| lint | `npm run lint` | PASS | 18s |
| unit+integration | `npm test` | PASS | 28s |
| production build | `npm run build` | PASS | 18s |
| playwright e2e | `npx playwright test` | PASS | 118s |
## Additional functional checks
- Runtime HTTP smoke: 39 passing checks, 0 failing checks. It exercises account isolation, guest tokens, ordered progression, repeat rewards and persistent sessions.
- Browser quest walkers used the visible Look around menu, inspection dialogs and puzzle controls. See evidence/quest-results.txt. They fetched public state for assertions and used the test answer fixtures. The server processed actions from the interface.
- Reseeding regression modifies a real demo moderation status, creates a user draft, records a visit, seeds twice and compares stored state and counts.
- Recovered artifact inspection: tilt, zoom in/out, reset and return to collection. Evidence board: selecting a link, pointer movement and keyboard repositioning. Existing journeys exercise valid/invalid theories and rewards.
- npm run verify:docker returned exit 2 because Docker Compose is unavailable. Production image build, restart and container persistence remain BLOCKED. Direct PostgreSQL migrations and a running production Next server were exercised separately.
## Environment recovery
The system Chromium binary was blocked at Unix socket creation. A headless Chromium distribution worked. Explicit loopback binding resolved Next's network-interface enumeration failure. A temporary verification copy with an external node_modules symlink could not build under Turbopack; the final run used local dependencies. The tsx CLI IPC socket was unavailable; the HTTP smoke script used the same tsx loader directly.
