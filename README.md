# ELSEWHERE — The Atlas of Impossible Cities

An interactive atlas of one city, **Meridian**, that exists in three realities — **NOCTURNE**, **VERDANT**, **ABYSS**. Explore locations, find artifacts, solve server-verified mysteries on an evidence board, keep an Explorer's Journal, and build and publish worlds of your own to **The Collective**.

Stack: Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · GSAP + Motion · React Three Fiber · Zustand · Zod · **Drizzle ORM** · PostgreSQL 16 · Vitest · Playwright.

## Easiest: run fully in Docker

Follow [START_HERE.md](START_HERE.md) to create the local session secret and start the application with Docker Desktop.

## Run it manually (Node.js on the host)

```bash
npm install
cp .env.example .env            # then set SESSION_SECRET (openssl rand -hex 32)
docker compose up -d db         # PostgreSQL 16 on host port 55432  (or point DATABASE_URL at your own Postgres)
npm run db:migrate              # apply SQL migrations in /drizzle
npm run db:seed                 # worlds, locations, artifacts, mysteries, achievements, demo community worlds
npm run dev                     # http://localhost:3000
```

Production without Docker: `npm run build && npm start` (requires `SESSION_SECRET` of 32+ characters; the server refuses to start with a missing, short or placeholder secret).

## Production with Docker

Development (`docker-compose.yml`) runs `next dev` with throw-away credentials. **Production uses a separate file**, `docker-compose.prod.yml`: multi-stage image, compiled `next start`, non-root user, health checks, strong credentials, database not published to the host, persistent volume.

```bash
cp .env.production.example .env.production          # set SESSION_SECRET and POSTGRES_PASSWORD (openssl rand -hex 32)
docker compose --env-file .env.production -f docker-compose.prod.yml up --build -d
docker compose --env-file .env.production -f docker-compose.prod.yml --profile seed run --rm seed     # first deploy (idempotent)
# optional admin:
docker compose --env-file .env.production -f docker-compose.prod.yml --profile tools run --rm -e ADMIN_EMAIL=you@example.com -e ADMIN_PASSWORD='a-strong-password' admin
docker compose --env-file .env.production -f docker-compose.prod.yml ps                  # db + web report "healthy"
docker compose --env-file .env.production -f docker-compose.prod.yml down                # stops, KEEPS data (never add -v unless you want to delete the database)
```

Startup order: `db` (healthy) -> `migrate` (applies pending SQL migrations only; retries while PostgreSQL boots) -> `web`. Seeding is explicit and idempotent; it never touches users, progress or user-made worlds. The site listens on `127.0.0.1:3000` (`WEB_HOST_PORT`, `WEB_BIND`). Put a TLS-terminating reverse proxy in front: session cookies are `Secure` in production, so login only works over HTTPS (or on `localhost`). Set `TRUSTED_PROXY_HOPS` to the number of proxies in front of the app so rate limiting sees the real client address.
Health endpoint: `GET /api/health` -> `200 {"status":"ok"}` or `503`.
Smoke test the whole stack (needs Docker): `npm run verify:docker`.

PowerShell (Windows) equivalents work unchanged; for secrets use `[Convert]::ToHexString` as in `.env.production.example`.

### Admin account
```bash
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-strong-password' npm run admin:promote
```
Promotes the account if it exists, otherwise creates it. `/admin` (moderation) is visible only to admins and 404s for everyone else.

### Other scripts
| Command | What it does |
|---|---|
| `npm run db:reset` | Deletes all players and user-made worlds, re-seeds content (refuses in production) |
| `npm run db:generate` | Generate a new Drizzle migration after editing `src/db/schema.ts` |
| `npm test` | Vitest: unit + integration against a real Postgres (`elsewhere_test`, created via `TEST_DATABASE_URL`) |
| `npm run test:e2e` | Playwright journeys against `http://localhost:3100` (starts `next dev -p 3100` if nothing is running; set `E2E_BASE_URL` to target another server) |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` |
| `npm run verify` / `npm run verify -- --e2e` | Typecheck + lint + Vitest + build (+ Playwright against the production build); writes `TEST_RUN_LOG.md` |
| `npm run verify:docker` | Builds and smoke-tests the production Docker stack |
| `npm run bench -- <label>` | Performance harness against a running production build (writes `benchmarks/bench-e2e-<label>.json`) |

Tests need Postgres running and the databases migrated (`elsewhere` for e2e, `elsewhere_test` for vitest; the vitest global setup migrates and seeds its own database).

## How the game works
- **Guests** can explore everything visible, discover artifacts and see the full UI. Progress lives in memory only; anything that needs saving prompts for an account.
- **Discovery** is server-enforced: you must have *visited* a place to find its artifacts; a clue needs its artifact (or place). Reward artifacts can only come from solving a mystery, and quest-reward artifacts only from completing their quest on the server.
- **Mysteries**: the solution (`solutionKey`) never leaves the server. A theory is two linked clues + a conclusion; it is verified inside a transaction with a row lock, a 3-second throttle, and the reward artifact is granted exactly once.
- **Hidden places**: type coordinates into the Atlas terminal (hints are scattered through lore and clues) — unlocks are per account.
- **Creator**: drafts are private; publishing validates server-side (name, tagline, description, ≥2 places with descriptions, ≥1 lore entry). Moderator-unpublished worlds cannot be re-published.

## Security notes
Passwords bcrypt-hashed; session tokens are random, stored only as an HMAC; httpOnly + SameSite=Lax cookie; same-origin check on every mutating API call; Zod validation on every input; ownership/role checks on creator and admin routes (other users' drafts return 404); user text is only rendered as text; in-memory rate limits on auth, quest-action, solve, unlock and report endpoints keyed on the proxy-reported client IP (single-instance only — use a shared store when scaling horizontally); security headers (`X-Frame-Options`, `nosniff`, `frame-ancestors 'none'`, HSTS in production); unparseable `Origin` headers are rejected with 403; quest-reward artifacts are granted only by the server-validated quest completion path.

## Project layout
`src/app` routes + API · `src/server` domain logic (no HTTP) · `src/db` schema · `src/seed` content · `src/components` UI · `tests` Vitest + Playwright · `scripts` seed/reset/admin.

## Documented decision: Drizzle instead of Prisma
The original spec asked for Prisma. The build sandbox blocked Prisma's engine download, so (with your approval) the data layer uses **Drizzle ORM** with the same relational model and SQL migrations in `/drizzle`.

The production smoke test generates a fresh Compose project, database credentials, image tags and a loopback port on every run. It removes that project's containers and volume after the checks. Run it from the extracted project directory with Docker Compose v2. The regular deployment continues to use its own project and volume.
