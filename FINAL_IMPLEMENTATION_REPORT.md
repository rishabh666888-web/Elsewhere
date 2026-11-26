# ELSEWHERE 2.0 release assessment
The updated application builds and runs against PostgreSQL. Browser and database evidence accompany the source. Deployment approval remains open because the production Compose stack could not be executed here and software-rendered Atlas shifts missed the frame-rate target.
## Changes and verification
| Area | Implementation and evidence |
|---|---|
| Database | Existing seeded worlds retain ownership, publication time and moderation status. Conflict updates require matching seed flags and an ownerless record. Demo slug collisions with user worlds skip child updates. Reserved system slug conflicts stop with an error. No migration is needed. |
| Nocturne | Platform deck and boundary, converging rails, layered canopy supports, rain texture and delayed signal lighting. Lighting reads the existing power flag. |
| Verdant | Glasshouse ribs, directional sunlight, repeated botanical fronds and water-state highlights. The existing pump and mirror puzzles continue to drive the transformation. |
| Abyss | Ribbed pressure frames, pipework and fasteners surround the observation window. A silhouette behind the glass appears with the validated structure reveal. |
| Nine other locations | The Look around menu is height-limited and scrollable on small screens. Each apparatus receives a distinct physical support, from market awning to lighthouse rock shelf. Existing hotspot anchors and rewards are retained. |
| Homepage | Hidden rain, rays and caustics now pause. The original audio-consent design, mute controls and portal were exercised by Playwright. |
| Atlas | The clue link uses a dark backing and light text across all realities. Escape now reaches the shift controller while keyboard focus is on the dial. |
| Artifacts and mysteries | Verified existing interfaces against recovered player data. Screenshot evidence includes an unlocked ticket and a populated board. |
| Security | Existing origin, session, authorization, production configuration and progression regression checks ran. This is functional coverage, not a penetration-test certification. |
| Deployment | Smoke runs generate unique Compose project and image names, test credentials, project-scoped volumes and an ephemeral loopback port. Checks stop on startup failure before any HTTP mutation. |
## Deployment
Use README.md for the deployment commands and required secrets. Use npm run verify:docker on a Docker Compose v2 host to exercise the isolated smoke stack. The regular production stack keeps its persistent named volume.
## Source changes
- docker-compose.prod.yml
- playwright.config.ts
- scripts/verify-all.mjs
- scripts/verify-prod-docker.mjs
- src/components/experience/Hud.tsx
- src/components/experience/InteractiveScene.tsx
- src/components/experience/SceneObject.tsx
- src/components/experience/scenes/AbyssChamber.tsx
- src/components/experience/scenes/MiniScene.tsx
- src/components/experience/scenes/NocturneStation.tsx
- src/components/experience/scenes/VerdantGreenhouse.tsx
- src/components/landing/landing.module.css
- src/components/world/AtlasClient.tsx
- src/seed/run.ts
- tests/reseed.test.ts
- README.md
## Remaining limitations
Docker runtime, physical-device touch, hardware-GPU frame times, extended memory soaking and field Core Web Vitals remain open. The before/after evidence uses one shared-host run per build. See the separate test, performance and visual reports for results and coverage.
