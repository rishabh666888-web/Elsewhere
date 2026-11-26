#!/usr/bin/env bash
# Sandbox-only helper (no Docker daemon here): start local Postgres, apply migrations, seed.
set -e
pg_ctlcluster 16 main start 2>/dev/null || true
for i in $(seq 1 20); do pg_isready -q && break; sleep 0.5; done
for db in elsewhere elsewhere_test; do
  DATABASE_URL=postgresql://elsewhere:elsewhere@localhost:5432/$db npx drizzle-kit migrate >/dev/null 2>&1 || true
done
npm run -s db:seed
