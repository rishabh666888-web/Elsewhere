#!/bin/sh
set -eu
printf '\n[ELSEWHERE] Applying PostgreSQL migrations...\n'
npm run db:migrate
printf '\n[ELSEWHERE] Seeding/updating initial content...\n'
npm run db:seed
printf '\n[ELSEWHERE] Starting Next.js on 0.0.0.0:3000...\n'
exec npm run dev -- --hostname 0.0.0.0
