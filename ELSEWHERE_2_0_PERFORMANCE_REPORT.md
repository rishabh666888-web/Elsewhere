# ELSEWHERE 2.0 — Performance report

**Status: PARTIAL. Final-build measurements were NOT produced in this pass.** The sandbox used for passes 4–5 has no network (so `npm ci` could not run), no PostgreSQL and no Docker, so the integrated production build could not be started and profiled. Nothing below is presented as a measurement of the final build.

## 1. What exists: recorded runs found in the ZIP (`benchmarks/*.json`)
Produced by the contributor harness `tests/performance-v2.bench.mjs` before this pass. Re-labelled here because the brief requires provenance.

| Item | Value |
|---|---|
| Browser | Chromium 153.0.8010.12 (headless) |
| Rendering | **Software (SwiftShader), no GPU**, 2 CPUs — pessimistic for WebGL, not representative of user hardware |
| Profiles | desktop 1440x900 (no throttle); mobile 390x844 with 4x CPU throttle |
| Scenario | Atlas page, scripted reality shifts + pointer interaction (~30–36 s), 1 repetition each |
| Dates | baseline 2026-11-12 08:29 UTC; "after" runs 2026-11-13 04:41–04:51 UTC |
| Caveat | Single runs, no confidence intervals. "after" is the pre-pass-5 code (pass 5 changed no rendering code). It is **not** the final integrated build measured under identical conditions, so treat as indicative only. |

### Desktop 1440x900 (software rendering)
| Run | Quality | Avg FPS | p50 / p95 frame ms | Frames >33 ms | Long tasks (count / ms) | LCP ms | CLS | Idle CPU busy |
|---|---|---|---|---|---|---|---|---|
| baseline | (pre-quality-system) | 13.7 | 66.6 / 166.7 | 79.0 % | 4 / 309 | 1768 | 0.044 | 11.6 % |
| after | HIGH | 17.0 | 50.0 / 116.6 | 79.2 % | 0 / 0 | 1076 | 0.077 | 7.5 % |
| after | BALANCED | 19.2 | 50.0 / 100.1 | 67.3 % | 2 / 113 | 1056 | 0.061 | 6.1 % |
| after | AUTO | 31.3 | 33.3 / 66.7 | 31.8 % | 1 / 69 | 1148 | 0.002 | 2.5 % |

### Mobile 390x844, 4x CPU throttle
| Run | Quality | Avg FPS | p95 frame ms | Frames >33 ms | Long tasks (count / blocking ms) | LCP ms | Idle CPU busy |
|---|---|---|---|---|---|---|---|
| baseline | — | 18.5 | 150 | 49.2 % | 109 / 8146 | 2024 | 78.2 % |
| after | HIGH | 47.4 | 49.9 | 7.5 % | 19 / 1306 | 1380 | 34.0 % |
| after | BALANCED | 48.1 | 33.4 | 7.0 % | 24 / 1565 | 1532 | 28.3 % |
| after | AUTO | 54.6 | 33.3 | 3.2 % | 11 / 703 | 1608 | 9.0 % |

Memory (10 navigations): heap +0.5 to +1.1 MB, DOM nodes did not grow, listener delta ≤ 5 in every run — no leak signal in this sample.

**Reading the data honestly.** Direction is consistent: lower frame times, far fewer long tasks and lower idle CPU than the baseline, and AUTO is the best mode in this environment. Absolute FPS on desktop is low only because of software WebGL. LOW mode is not in these files; the new harness includes it.

## 2. Bottlenecks and optimizations implemented (by the earlier performance contributor; unchanged in pass 5)
Quality governor (HIGH / BALANCED / LOW / AUTO, `src/lib/performance-v2.ts`), demand-driven rendering and visibility-aware loops, static-vs-animated layer separation (pass 4 added Atlas depth as **static** SVG layers with zero per-frame cost), reduced particle counts on weaker tiers, GSAP cleanup on unmount.

## 3. NOT done / how to finish on your machine
1. Start the production build (`npm run build && npm start`, or the prod Docker stack) and run `npm run bench -- final 3` (label, then repetitions). One invocation covers AUTO, HIGH, BALANCED and LOW for the Atlas (the quality is injected through `localStorage["elsewhere:quality-v2"]`). Use `E2E_GPU=1` on a machine with a real GPU to drop the SwiftShader flags. The harness was made portable in pass 5 (it had sandbox-specific absolute paths) and covers homepage load, Atlas idle/pan/zoom/shift per quality, a world scene, and mobile Atlas.
2. Run a Lighthouse pass on `/` and `/atlas`.
3. Profile artifact viewer and evidence board (not covered by the harness).
4. Record the results in this file next to the table above.

Syntax of the portable harness was checked (`node --check`); it was **not executed** in pass 5.
