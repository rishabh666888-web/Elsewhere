# Local verification run

Date: 2026-11-13T06:33:54.682Z
Node: v24.22.1 on linux

| Step | Command | Result | Time |
|---|---|---|---|
| typecheck | `npm run typecheck` | PASS | 11s |
| lint | `npm run lint` | PASS | 18s |
| unit+integration | `npm test` | PASS | 28s |
| production build | `npm run build` | PASS | 18s |
| playwright e2e | `npx playwright test` | PASS | 118s |
