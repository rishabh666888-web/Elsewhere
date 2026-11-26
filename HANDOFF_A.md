# HANDOFF A — Homepage + Immersive Audio

## Read this first: what was and was not verified
`00_SHARED_INTEGRATION_CONTRACT.md` was **not** in the uploads, so ownership was taken from the Person A brief only.
The sandbox has no network and no `node_modules`, so **`npm run typecheck`, `lint`, `test` (needs Postgres) and `next build` were NOT run.**
Instead I bundled the real homepage, nav and audio provider with esbuild (stubbing only `next/link`, `next/navigation`, `zustand`, `lucide-react`, `motion/react`) and drove it in headless Chromium with Playwright against the **real Web Audio engine**. Please run the real gates locally (commands at the bottom).
Not rendered in my environment: Cormorant Garamond / Inter / JetBrains Mono (a fallback serif was used, so type metrics will differ slightly); Tailwind (my new files use a CSS Module, existing components keep theirs).

## Before → after
**Before:** hero = heading + R3F ring particles over an SVG; a fake 1.5 s "Calibrating" loader; sound only in the nav icon; then pinned lore lines, three equal cards, an Atlas preview, an orbiting artifact ring, a creator demo, a final CTA. Audio: 3 detuned saw/triangle drones (a continuous tone), one timer-based blip, stop() only suspended, nothing disposed.
**After (6 beats):**
1. **Arrival** — a layered *observatory aperture*: lens onto the current reality (sky → 3 silhouette depths → weather → glass glare → refraction rings → instrument rings with the 03:17 bearing text). Pointer moves parallax + light; scroll sinks the horizon and dilates the aperture; Enter Elsewhere zooms it while the portal route transition runs (no added delay). Entrance is CSS-only (~2.4 s), skippable (Skip button or any input), skipped for repeat visits in a session, and instant with reduced motion. **The fake loader is removed.** **NOCTURNE / VERDANT / ABYSS dial** changes lighting, weather motif (rain / light shafts / caustics), the scene (iris wipe) and the sound together.
2. **The fractured Meridian** — the real city map in all three skins cut by two jagged, draggable fractures (mouse, touch, keyboard sliders; one demo sweep the first time it is seen).
3. **World triptych** — asymmetric overlapping plates, pointer-lit, each linking to `/atlas?r=<reality>` via the portal transition.
4. **A signal at 03:17** — CSS-sticky scrubbed scene: clock 03:14→03:17, converging rings, lens comes into focus, three signals lock into one. The canvas trace is capped at DPR 1.5, only draws on screen, and its amplitude follows the **real** audio level when sound is on (labelled "Illustrative" when off).
5. **How exploration works** — 4-step interactive preview (lens → clock hands → match evidence → reveal), labelled *Preview. Illustrative only, not live gameplay.* It touches no game state/DB.
6. **The invitation** — door opens on scroll, Enter Elsewhere / Explore the Atlas, and a "Beyond the Atlas" index so Artifacts, Mysteries, Journal, Creator, Collective stay reachable.

## Audio
- First screen shows **BEST EXPERIENCED WITH SOUND / ENABLE IMMERSIVE AUDIO / CONTINUE SILENTLY** inside the hero (not a modal). Muted by default; nothing creates an AudioContext before the click.
- One engine: `AudioProvider` owns one `Soundscape`. Hero gate, nav button, `/enter` and the signal scene all call the same `enable()/disable()`.
- Preference (`elsewhere.audio.pref` = on|off) and volume persist. On a return visit with "on" the browser needs a fresh gesture, so the hero offers **RESUME IMMERSIVE AUDIO** (and the nav shows a gold dot); with "off" it shows a compact chip. No autoplay, ever.
- Hidden tab → fade out + `ctx.suspend()`; visible → resumes. Unmount → `dispose()` closes the context.
- `Soundscape` rebuilt: fixed graph built once (no node churn on reality change), pink-noise layers (rain / wind / water), pure sine hum with slow beating (no saw/continuous harsh tone), one-shot events that disconnect themselves (rail clack + distant train / distant bird / sonar ping + bubbles), compressor, analyser (`getLevel()`), fade in/out, suspend-timer race fixed.
- `useAudio()` is backwards compatible; added `preference, enable, disable, getLevel`.

## Files
Edited: `src/lib/soundscape.ts`, `src/components/providers/Audio.tsx`, `src/components/nav/ObservatoryNav.tsx` (audio button only), `src/components/landing/{Landing,EnterClient,PortalScene}.tsx`.
New (landing/): `HeroSection, Aperture, RealityDial, AudioGate, EnterButton, FracturedMeridian, WorldTriptych, SignalScene, ExplorationPreview, Invitation` `.tsx`, `fx.tsx`, `worldCopy.ts`, `landing.module.css`.
Tests: `tests/landing-a-helpers.test.ts` (4 tests, logic run & passing via esbuild shim), `tests/e2e/landing-a.spec.ts` (not executed).
Untouched: `page.tsx`, `enter/page.tsx`, `PortalBackdrop.tsx`, all shared files. **No integration patches needed.**

## Verified in the browser harness (headless Chromium)
Sound gate fully above the fold at 360×640, 820×1100, 1366×768, 1920×1080; no horizontal overflow; muted on load; enable → `enabled` true and analyser level > 0; nav label syncs; nav mute → hero chip; pref persisted; hidden tab → level 0, visible → level > 0; return visit doesn't autoplay and restores volume; Continue silently stores "off"; dial click + arrow-key wrap; Enter Elsewhere → `/enter`; h1 `aria-label` unchanged; fracture mouse-drag and keyboard; signal clock 03:14/03:16/03:17; all 4 preview steps; reduced motion shows H1 immediately; zero page/console errors. Screenshots are in `verification/`.

## Performance choices
No WebGL on the homepage (the aperture is SVG/CSS layers, identical on every device, so there is no WebGL fallback to fail). One pointer rAF loop that only runs while the pointer moves and writes CSS variables (no React state per frame). Scroll listeners attach only near the viewport. Offscreen animations pause via `data-inview`. Heavy scenes mount lazily (`LazyMount`). Max two hero scenes mounted at once. Canvas capped. `/enter` WebGL ring now stops rendering in hidden tabs. I intentionally did **not** use GSAP/ScrollTrigger on the homepage: CSS sticky + one passive listener is lighter and has no pin-spacer layout jumps; `gsap` remains used by `fx/CinematicHeading`.

## Open issues / decisions to review
- `e2e/journeys.spec.ts` selectors still match (h1 aria-label, "enter elsewhere" link, "simply enter" button) but I could not run it.
- Nav is transparent on `/` (pre-existing), so its logo can sit over triptych imagery.
- Intro "seen" flag is `sessionStorage`; the CSS entrance always starts at first paint and jumps to its end state on hydration for repeat visits.
- Atlas must honour `?r=` (the old landing used the same link).
- The old Artifacts-orbit and Creator-demo sections were replaced by the "Beyond the Atlas" index; restore them if product wants them on the homepage.
- Hero `h1` on desktop is `min(4.9vw, 9.6dvh)`; tune after seeing real Cormorant.

## Local instructions
```
unzip ELSEWHERE_FIXED_DOCKER.zip && cd elsewhere && unzip -o ../ELSEWHERE_PERSON_A.zip
npm ci && npm run typecheck && npm run lint && npm test && npm run build
npm run dev   # open http://localhost:3000 ; try with and without prefers-reduced-motion
npx playwright test tests/e2e/landing-a.spec.ts tests/e2e/journeys.spec.ts
```
