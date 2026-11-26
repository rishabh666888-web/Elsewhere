# ELSEWHERE 2.0 integration

Applied three disjoint file manifests to the original Docker project. All original application routes remain present. The homepage shares one consent-controlled sound engine with navigation and gameplay. The action API exposes stage, boolean flags, inventory IDs, completion and optional event ID inside the existing data envelope. Detailed narrative events are under eventDetail, and the client still receives the rich state. Visual quality is available in Settings, limits entry-scene particles and resolution, and simplifies gameplay motion. Global button reset and route animation follow C’s handoff. Feature-specific tests retain their submitted names.

## Verification

A standalone Node 24 check exercised the actual quest reducer with the supplied test answers and reached completion for all 12 visible locations, including all three flagships. All project @/ imports resolved on disk. Both migration files match the journal and their schema snapshot chain is consistent. Migration 0001 adds the experience table, constraints and indexes. See START_HERE.md for first boot and migrations.

Docker and PostgreSQL were unavailable. The npm cache lacked required packages and the registry connection timed out. Integrated typecheck, lint, Vitest, production build, browser journeys, database migration/seed execution and performance measurements remain unverified. The screenshots and benchmark JSON are from Person C’s independent build. The branch handoffs describe separate environments.

The existing discover-artifact endpoint retains the original visit-based rules. A visited player can obtain a location artifact through that endpoint before solving its quest. Quest completion and the world-changer achievement still require the gameplay sequence. Hidden locations retain their original mechanics.

## Reproduction

After installing the locked dependencies and configuring a development and disposable test database per the project test setup, run npm run typecheck, npm run lint, npm test, npm run build and npm run test:e2e. The separate HTTP journey script accepts BASE_URL and runs with npx tsx tests/e2e/experience-api.smoke.ts. See HANDOFF_C.md for the production benchmark method.

## Contributor files added or changed relative to the base

### ELSEWHERE_PERSON_A

- HANDOFF_A.md
- src/lib/soundscape.ts
- src/components/providers/Audio.tsx
- src/components/nav/ObservatoryNav.tsx
- src/components/landing/Landing.tsx
- src/components/landing/EnterClient.tsx
- src/components/landing/FracturedMeridian.tsx
- src/components/landing/Aperture.tsx
- src/components/landing/HeroSection.tsx
- src/components/landing/Invitation.tsx
- src/components/landing/SignalScene.tsx
- src/components/landing/worldCopy.ts
- src/components/landing/WorldTriptych.tsx
- src/components/landing/ExplorationPreview.tsx
- src/components/landing/PortalScene.tsx
- src/components/landing/landing.module.css
- src/components/landing/fx.tsx
- src/components/landing/RealityDial.tsx
- src/components/landing/EnterButton.tsx
- src/components/landing/AudioGate.tsx
- tests/landing-a-helpers.test.ts
- tests/e2e/landing-a.spec.ts

### ELSEWHERE_PERSON_B

- HANDOFF_B.md
- drizzle/0001_experience_states.sql
- drizzle/meta/0001_snapshot.json
- drizzle/meta/_journal.json
- src/components/world/LocationClient.tsx
- src/db/schema.ts
- src/seed/content.ts
- src/server/experience.ts
- src/features/experience/catalog.ts
- src/features/experience/useExperience.ts
- src/features/experience/quests/index.ts
- src/features/experience/quests/helpers.ts
- src/features/experience/quests/nocturne.ts
- src/features/experience/quests/abyss.ts
- src/features/experience/quests/verdant.ts
- src/features/experience/quests/minis.ts
- src/features/experience/engine.ts
- src/features/experience/types.ts
- src/components/experience/useSceneSound.ts
- src/components/experience/SceneObject.tsx
- src/components/experience/PuzzlePanel.tsx
- src/components/experience/scenes/MiniScene.tsx
- src/components/experience/scenes/NocturneStation.tsx
- src/components/experience/scenes/AbyssChamber.tsx
- src/components/experience/scenes/VerdantGreenhouse.tsx
- src/components/experience/Hud.tsx
- src/components/experience/InteractiveScene.tsx
- src/app/api/experiences/[worldSlug]/[locationSlug]/route.ts
- src/app/api/experiences/[worldSlug]/[locationSlug]/actions/route.ts
- tests/experience-engine.test.ts
- tests/experience-server.test.ts
- tests/experience-boundary.test.ts
- tests/e2e/experience-api.smoke.ts

### ELSEWHERE_PERSON_C

- src/components/providers/Cursor.tsx
- src/components/providers/PortalTransition.tsx
- src/components/world/AtlasClient.tsx
- src/components/world/LocationMarker.tsx
- src/components/world/RealitySwitcher.tsx
- src/components/scenes/WorldScene.tsx
- src/components/scenes/AtlasStage.tsx
- src/components/scenes/CityMap.tsx
- src/components/fx/MagneticButton.tsx
- src/components/fx/ParticleField.tsx
- src/components/fx/CinematicHeading.tsx
- src/components/fx/useParallax.ts
- src/components/performance-v2/index.ts
- src/components/performance-v2/useQuality.ts
- src/components/performance-v2/QualityScope.tsx
- src/components/performance-v2/performance-v2.module.css
- src/components/performance-v2/QualityControl.tsx
- src/components/mystery/EvidenceBoard.tsx
- src/components/artifacts/ArtifactCollection.tsx
- src/components/artifacts/ArtifactViewer.tsx
- src/components/artifacts/DiscoveryReveal.tsx
- src/styles/atlas-v2.module.css
- src/lib/performance-v2.ts
- tests/performance-v2.test.ts
- tests/performance-v2.bench.mjs
- tests/e2e/atlas-v2.spec.ts
- HANDOFF_C.md
- screenshots/before-atlas-desktop-selected.png
- screenshots/before-atlas-mobile360-abyss.png
- screenshots/final-atlas-mobile360-verdant.png
- screenshots/final-atlas-mobile360-nocturne.png
- screenshots/before-atlas-mobile360-verdant.png
- screenshots/before-atlas-desktop-nocturne.png
- screenshots/final-atlas-mobile360-selected.png
- screenshots/final-atlas-desktop-abyss.png
- screenshots/final-atlas-desktop-verdant.png
- screenshots/before-atlas-desktop-verdant.png
- screenshots/final-atlas-desktop-nocturne.png
- screenshots/before-atlas-mobile360-selected.png
- screenshots/before-atlas-mobile360-nocturne.png
- screenshots/before-atlas-desktop-abyss.png
- screenshots/final-atlas-desktop-selected.png
- screenshots/final-atlas-mobile360-abyss.png
- benchmarks/bench-after-auto.json
- benchmarks/bench-after-balanced.json
- benchmarks/bench-after-high.json
- benchmarks/bench-baseline.json