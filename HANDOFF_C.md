# HANDOFF_C — Person C: Performance + Atlas polish

Scope followed: only owned paths were edited (verified with `diff -r` against the pristine upload — see "Files"). No new dependencies, no package/lockfile/config changes, no secrets in the zip.

## 1. Files

**Modified (owned):**
`src/components/world/{AtlasClient,RealitySwitcher,LocationMarker}.tsx` ·
`src/components/scenes/{AtlasStage,CityMap,WorldScene}.tsx` ·
`src/components/fx/{useParallax.ts,ParticleField,MagneticButton,CinematicHeading}.tsx` ·
`src/components/providers/{Cursor,PortalTransition}.tsx` ·
`src/components/artifacts/{ArtifactViewer,DiscoveryReveal,ArtifactCollection}.tsx` ·
`src/components/mystery/EvidenceBoard.tsx`

**New:** `src/lib/performance-v2.ts` · `src/components/performance-v2/{index.ts,useQuality.ts,QualityScope.tsx,QualityControl.tsx,performance-v2.module.css}` · `src/styles/atlas-v2.module.css` · `tests/performance-v2.test.ts` · `tests/e2e/atlas-v2.spec.ts` · `tests/performance-v2.bench.mjs`

## 2. What changed (and why)

Root causes found in the baseline (profiling, not guesses): SVG-internal infinite animations and animated `drop-shadow` repainting the whole map; a React render on every pointermove; a full-viewport SVG displacement filter during reality shifts; `backdrop-filter` plates; permanent rAF loops (cursor, parallax) even when idle; `mix-blend` caustics; a 12 s tween stack.

- **Atlas** – static base SVG + small animated overlay; camera lives in a ref and is written straight to the DOM (rAF-coalesced, no React renders while panning). Pan/inertia/pinch/wheel, keyboard (arrows, +/-, 0), minimap, `flyTo` that keeps targets clear of the inspector. Other realities are pre-mounted hidden after first paint (not on LOW / reduced motion).
- **Reality Shift** – 0.8–1.8 s (1.5 / 1.1 / 0.8 s by tier), iris reveal via WAAPI + world-specific FX (NOCTURNE scan bar, VERDANT wash, ABYSS sonar rings). Skippable with Escape / click / Space / Enter. Reduced motion = 220 ms fade. Same city, rewritten: layout identical, palette/lighting/signage/atmosphere differ.
- **Mobile** – Places chip row (every marker reachable at 360 px), bottom-sheet inspector with a pinned "Enter location" CTA, coordinate terminal toggle, 56 px reality segments, radiogroup + arrow/Home/End keys, aria-live announcements.
- **Artifacts** – tactile viewer (drag/pinch/keyboard/toolbar, idle sway only when visible and allowed, pause button), discovery reveal with focus trap + visible Close + Escape.
- **Evidence board** – draggable cards, arrow-key move, tap-select + tap-to-place (touch alternative to drag), theory string, "Tidy board", layout persisted per mystery in localStorage. **The solve call is unchanged** (`POST /api/mysteries/<slug>/solve`); nothing is solved or revealed client-side.
- **Quality system** – `HIGH | BALANCED | LOW | AUTO` (below).

## 3. Quality API (for Persons A/B to opt in)

```ts
import { useQuality, QualityScope, QualityControl } from "@/components/performance-v2";
import { scaleCount, QUALITY_PROFILES } from "@/lib/performance-v2";

const { tier, setting, profile } = useQuality();   // tier: "high"|"balanced"|"low"
scaleCount(34, tier)                                // particle count with a floor (LOW is sparse, not empty)
profile.{particleScale, ambient, blur, parallax, shiftMs, maxDpr, svgFilters}
<QualityScope>…</QualityScope>                      // sets data-quality / data-ambient for CSS
<QualityControl placement="up|down|left" compact /> // accessible radiogroup
<ParticleField quality="low" />                     // optional prop; defaults to the global tier
```
- Persisted in `localStorage["elsewhere:quality-v2"]`; AUTO's runtime downgrade is `sessionStorage` only. Event: `elsewhere:quality-change`.
- AUTO = conservative heuristic (reduced-motion/save-data/≤2 GB/≤2 cores → LOW; strong + fine pointer + wide → HIGH; else BALANCED) plus a downgrade-only frame probe (p90 > 42 ms for 3 consecutive windows). It never upgrades at runtime.
- OS reduced motion forces LOW unless the person explicitly picks HIGH.
- SSR-stable default (`high`) so there is no hydration mismatch.

## 4. Integration patches (integrator applies — files I may not edit)

1. **Global settings** – add the picker where settings live, e.g. `src/app/settings/page.tsx` (or the nav menu):
   ```tsx
   import { QualityControl } from "@/components/performance-v2";
   <section aria-labelledby="q-h"><h2 id="q-h">Visual quality</h2><QualityControl placement="down" /></section>
   ```
   Until then the Atlas HUD has its own compact picker, so the feature is usable now.
2. **`src/app/globals.css` — make `page-enter` opacity-only (recommended):**
   ```css
   @keyframes page-enter { from { opacity: 0 } to { opacity: 1 } }
   ```
   Why: the `filter: blur(10px)` on the route wrapper made Chrome register a layout shift on the last frame when many composited children are present (measured CLS 0.19–0.56 on the Atlas, 0 with the animation off). I added a scoped workaround in my own CSS module (`.page-enter:has(.stage){animation:none}`), so the Atlas is clean today; the global fix helps every other page.
3. **Other pages' scenes** (Person A/B): wrap heavy scenes in `<QualityScope>` and scale particles with `scaleCount`. Not required for compatibility.
4. **Dependencies:** none.

## 5. Compatibility guarantees
- Public exports/props unchanged: `WorldScene`, `useParallax`, `PortalProvider`/`usePortal`, `ParticleField`, `MagneticButton`, `CinematicHeading`, `RealitySwitcher`, `LocationMarker`, `AtlasClient`, `CityMap` (`{reality, unlockedSeam, particles, ambient}`), `AtlasStage` (additive optional props only: `controlsExtra`, `onShiftStart`, `onShiftEnd`; `interactive={false}` landing usage preserved; handle adds `flyTo/zoomBy/reset/skipShift/reveal`).
- True routes preserved (`/atlas`, `/worlds/<slug>/locations/<loc>`); no API/DB/server changes.
- Existing e2e journeys A–E all pass unmodified.

## 6. Measurements

**Method** (`tests/performance-v2.bench.mjs`, production `next build && next start`, same machine for every row, Chromium via Playwright + CDP): load (LCP/CLS observers, transferred bytes), 6 s idle CPU (`Performance.getMetrics`), then ~30 s of scripted interaction (reality switch → marker select → drag-pan → wheel zoom, repeated) recording rAF frame deltas, long tasks, event timings and CPU; then 10 client navigations Atlas↔Artifacts with forced GC before/after (heap, DOM nodes, listeners). Profiles: desktop 1440×900, and mobile 390×844 @2× DPR with **4× CPU throttling**.

**Limits (read before quoting numbers):** headless Chromium with **software rendering, 2 vCPU, no GPU** — absolute fps is far below real hardware; only same-machine relative comparisons are meaningful. One run per cell (no confidence intervals), so differences of a few percent are noise. "INP" is the p98 of Event Timing durations during the scripted run (a proxy, not field INP). AUTO on this 2-core box resolves to LOW, so the `auto` rows are LOW-tier numbers.

| Profile | Metric | Baseline | HIGH | BALANCED | AUTO (=LOW here) |
|---|---|---|---|---|---|
| Desktop | avg fps / p95 frame | 13.7 / 167 ms | 17.0 / 117 ms | 19.2 / 100 ms | 31.3 / 67 ms |
| Desktop | frames > 33 ms | 79 % | 79 % | 67 % | 32 % |
| Desktop | long tasks (count / ms) | 4 / 309 | 0 / 0 | 2 / 113 | 1 / 69 |
| Desktop | event p98 | 432 ms | 200 ms | 160 ms | 144 ms |
| Desktop | idle CPU | 11.6 % | 7.5 % | 6.1 % | 2.5 % |
| Mobile 4×CPU | avg fps / p95 frame | 18.5 / 150 ms | 47.4 / 50 ms | 48.1 / 33 ms | 54.6 / 33 ms |
| Mobile 4×CPU | frames > 33 ms | 49 % | 7.5 % | 7.0 % | 3.2 % |
| Mobile 4×CPU | long tasks (count / ms) | 109 / 8146 | 19 / 1306 | 24 / 1565 | 11 / 703 |
| Mobile 4×CPU | event p98 | 440 ms | 120 ms | 144 ms | 136 ms |
| Mobile 4×CPU | idle CPU | 78 % | 34 % | 28 % | 9 % |
| Load (both) | LCP desktop / mobile | 1768 / 2024 ms | 1076 / 1380 | 1056 / 1532 | 1148 / 1608 |
| Load (both) | transferred | ~450 KB | ~460 KB | ~463 KB | ~458 KB |
| Memory, 10 navs | heap Δ / DOM nodes Δ / listeners Δ (desktop) | +0.7 MB / −52 / +4 | +0.8 / −799 / +2 | +0.9 / −787 / +2 | +1.1 / −30 / +4 |

Honest reading:
- Mobile (the case that mattered) improved a lot at every tier: ~2.5× fps, 10×-fewer long-task time at AUTO/LOW, idle CPU 78 % → 9–34 %.
- Desktop at HIGH/BALANCED is still **not smooth in this software-rendered environment** (17–19 fps; 67–79 % of frames > 33 ms) — improved over baseline but I cannot claim 60 fps there; the large full-viewport compositing is what a GPU-less renderer cannot absorb. LOW/AUTO is the tier that is fluid here. I have no real-GPU measurement.
- Transfer size is flat (~+10 KB for new code, offset elsewhere) — I did not reduce bytes.
- CLS: ≤ 0.01 on isolated reloads (desktop and mobile, 3 runs each) after the `page-enter` workaround. The in-benchmark load CLS ranged 0–0.077 because load overlaps with heavy work; all rows are < 0.1 but not identical run to run. Before the workaround mobile CLS measured 0.19–0.56.
- Memory: no leak signal — heap growth ≤ ~1 MB over 10 round trips, DOM node count falls, listener delta ≤ baseline's. (Heap deltas are a single run each.)
- An earlier benchmark pass was discarded because Postgres had died mid-session (pages returned 500, producing meaningless 60 fps/0 CLS); all numbers above are from a re-run with a healthy DB and verified markers rendered.

## 7. Tests executed (real results)
- `npx tsc --noEmit` — clean
- `npm run lint` — clean
- `npm test` (vitest) — 6 files / 49 tests passed (includes `tests/performance-v2.test.ts`: tier resolution, profile monotonicity, probe hysteresis)
- `npm run build` — success
- Playwright against the production build: **19/19 passed** (8 new in `atlas-v2.spec.ts` + existing journeys A–E). New coverage: reality shifts in all 3 worlds, marker select → enter location → correct route, Escape, skip + rapid switching, quality picker persistence + keyboard, reduced motion, 360 px (no horizontal scroll, places row, CTA on-screen), keyboard zoom/focus, artifact page, evidence board desktop + 360 list view.
- The new e2e found a real bug (reality-dial wrapper intercepting clicks on the HUD quality button); fixed (`pointer-events-none` wrapper) and re-verified.
- **Not run:** tablet-size and real-device/screen-reader passes (no AT available); touch drag on a physical device; a real GPU. Keyboard + reduced-motion + 360/390 were covered by the specs above.

## 8. Screenshots
`screenshots/before-*` vs `screenshots/final-*` — Atlas desktop and 360 px in NOCTURNE / VERDANT / ABYSS plus inspector open.

## 9. Open issues / notes for the integrator
- Desktop software-render smoothness limit above; AUTO on ≤2-core machines picks LOW by design.
- The global `button{background:none}` (unlayered) overrides the layered `.btn` class, so `.btn` buttons render unstyled; `MagneticButton` works around it with inline background. Fix in globals.css: put that reset inside `@layer base`.
- `page-enter` blur filter (see §4.2).
- Artifact viewer / discovery reveal / board were verified by e2e and code, but I did not capture before/after screenshots for them.
- Board layout is stored per mystery in localStorage (client-only, not synced across devices).
